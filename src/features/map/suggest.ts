import { z } from "zod";
import { logEvent } from "@/server/log";
import { markServed } from "./lookup";
import type { Place } from "./places";

/**
 * Search-as-you-type suggestions, called only from the server so no key ever
 * reaches the browser. Only the typed text is sent.
 *
 * - LocationIQ when LOCATIONIQ_API_KEY is set. Free plan: 2 requests a second,
 *   5,000 a day, answers kept up to 48 hours, a visible "Search by
 *   LocationIQ.com" link.
 * - Otherwise Photon (photon.komoot.io), OpenStreetMap data, no key. Its public
 *   server asks for fair, occasional use, so requests are spaced a second apart
 *   per server instance and answers are cached.
 */
const ENDPOINT = process.env.LOCATIONIQ_ENDPOINT ?? "https://api.locationiq.com/v1/autocomplete";
const PHOTON = process.env.PHOTON_ENDPOINT ?? "https://photon.komoot.io/api/";
const KEEP_MS = 47 * 60 * 60 * 1000;

export type Source = "locationiq" | "photon";
export const suggestionSource = (): Source =>
  process.env.LOCATIONIQ_API_KEY ? "locationiq" : "photon";

/**
 * Old and common names that map services file under the official one, so
 * typing "Bang" or "Bombay" still finds Bengaluru or Mumbai.
 */
export const ALIASES: Record<string, string> = {
  bangalore: "Bengaluru",
  bengalooru: "Bengaluru",
  bombay: "Mumbai",
  madras: "Chennai",
  calcutta: "Kolkata",
  gurgaon: "Gurugram",
  poona: "Pune",
  mysore: "Mysuru",
  pondicherry: "Puducherry",
  pondy: "Puducherry",
  trivandrum: "Thiruvananthapuram",
  baroda: "Vadodara",
  benares: "Varanasi",
  banaras: "Varanasi",
  cochin: "Kochi",
  calicut: "Kozhikode",
  mangalore: "Mangaluru",
  ooty: "Udhagamandalam",
  allahabad: "Prayagraj",
  vizag: "Visakhapatnam",
  simla: "Shimla",
  orissa: "Odisha",
  hubli: "Hubballi",
  belgaum: "Belagavi",
};

/** Official names for an alias that the typed text starts (3+ letters). */
export function aliasesFor(text: string): string[] {
  const typed = text.trim().toLowerCase();
  if (typed.length < 3) return [];
  return [
    ...new Set(
      Object.entries(ALIASES)
        .filter(([alias]) => alias.startsWith(typed) || typed.startsWith(alias))
        .map(([, name]) => name)
        .filter((name) => !name.toLowerCase().startsWith(typed)),
    ),
  ];
}

const item = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  display_place: z.string().optional(),
  display_name: z.string(),
  class: z.string().optional(),
  address: z
    .object({
      name: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      country: z.string().optional(),
    })
    .default({}),
});

/** Kinds of result that are never a trip stop (shops, buildings, roads). */
const NOT_A_PLACE = new Set(["amenity", "building", "craft", "highway", "office", "shop", "man_made"]);

/** Reads LocationIQ's reply: name, then city/state/country, one per region. */
export function parseSuggestions(body: unknown): Place[] {
  const list = z.array(z.unknown()).safeParse(body);
  if (!list.success) return [];
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const raw of list.data) {
    const parsed = item.safeParse(raw);
    if (!parsed.success) continue;
    const r = parsed.data;
    if (r.class && NOT_A_PLACE.has(r.class)) continue;
    const name = r.display_place || r.address.name || r.display_name.split(",")[0];
    const region = [r.address.city, r.address.state, r.address.country]
      .filter((part): part is string => Boolean(part) && part !== name)
      .filter((part, i, all) => all.indexOf(part) === i)
      .join(", ");
    const key = `${name}|${region}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name, region, lat: r.lat, lon: r.lon });
  }
  return out;
}

const feature = z.object({
  geometry: z.object({ coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]) }),
  properties: z.object({
    name: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    country: z.string().optional(),
    osm_key: z.string().optional(),
  }),
});

/** Reads Photon's reply the same way: name, then city/state/country. */
export function parsePhoton(body: unknown): Place[] {
  const list = z.object({ features: z.array(z.unknown()) }).safeParse(body);
  if (!list.success) return [];
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const raw of list.data.features) {
    const parsed = feature.safeParse(raw);
    if (!parsed.success) continue;
    const { properties: p, geometry } = parsed.data;
    if (!p.name || (p.osm_key && NOT_A_PLACE.has(p.osm_key))) continue;
    const region = [p.city, p.state, p.country]
      .filter((part): part is string => Boolean(part) && part !== p.name)
      .filter((part, i, all) => all.indexOf(part) === i)
      .join(", ");
    const key = `${p.name}|${region}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name: p.name, region, lat: geometry.coordinates[1], lon: geometry.coordinates[0] });
  }
  return out;
}

// Shared across bundles in one server process, like the lookup's cache.
const shared = globalThis as typeof globalThis & {
  __suggestCache?: Map<string, { at: number; places: Place[] }>;
  __suggestNext?: number;
};
const cache: Map<string, { at: number; places: Place[] }> = (shared.__suggestCache ??= new Map());

/** Suggestions for partly typed text, aliases first; null when the service fails. */
export async function suggestPlaces(text: string): Promise<Place[] | null> {
  const query = text.trim().slice(0, 120);
  if (query.length < 2) return [];
  // An old name ("Bang…" for Bangalore) is looked up by its official name only:
  // one request, and the town people mean comes first.
  const official = aliasesFor(query);
  const answers = await Promise.all((official.length ? official : [query]).map((q) => ask(q)));
  if (answers.every((a) => a === null)) return null;
  const seen = new Set<string>();
  return answers
    .flatMap((a) => a ?? [])
    .filter((p) => {
      const key = `${p.name}|${p.region}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 6);
}

async function ask(text: string): Promise<Place[] | null> {
  const source = suggestionSource();
  const query = text.toLowerCase();
  const cacheKey = `${source}:${query}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < KEEP_MS) return markServed(hit.places);

  // Requests from this server instance are spaced out, per the providers' terms.
  const gap = source === "locationiq" ? 550 : 1000;
  const next = shared.__suggestNext ?? 0;
  const wait = Math.max(0, next - Date.now());
  shared.__suggestNext = Math.max(next, Date.now()) + gap;
  if (wait > 2500) return null; // Too busy: the field falls back to search on blur.
  if (wait) await new Promise((done) => setTimeout(done, wait));

  try {
    if (source === "locationiq") {
      const params = new URLSearchParams({
        key: process.env.LOCATIONIQ_API_KEY ?? "",
        q: query,
        limit: "8",
        "accept-language": "en",
        dedupe: "1",
      });
      const response = await fetch(`${ENDPOINT}?${params}`, {
        signal: AbortSignal.timeout(4000),
        cache: "no-store",
      });
      // 404 is LocationIQ's "no matches".
      if (response.status === 404) return remember(cacheKey, []);
      if (!response.ok) return failed(response.status);
      return remember(cacheKey, parseSuggestions(await response.json()).slice(0, 6));
    }
    const params = new URLSearchParams({ q: query, limit: "8", lang: "en" });
    // Towns and regions, biased towards India where most trips here start.
    for (const layer of ["city", "locality", "state", "country"]) {
      params.append("layer", layer);
    }
    params.set("lat", "21");
    params.set("lon", "78");
    params.set("zoom", "5");
    params.set("location_bias_scale", "0.5");
    const response = await fetch(`${PHOTON}?${params}`, {
      headers: { "User-Agent": "trip-planner-web/1.0" },
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!response.ok) return failed(response.status);
    return remember(cacheKey, parsePhoton(await response.json()).slice(0, 6));
  } catch (error) {
    return failed(error instanceof Error && error.name === "TimeoutError" ? "timeout" : "error");
  }
}

function failed(status: number | string) {
  logEvent("place_suggest_failed", { status });
  return null;
}

function remember(query: string, places: Place[]) {
  if (cache.size >= 1000) cache.clear();
  cache.set(query, { at: Date.now(), places });
  markServed(places);
  return places;
}
