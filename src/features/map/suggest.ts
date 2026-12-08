import { z } from "zod";
import { logEvent } from "@/server/log";
import type { Place } from "./places";

/**
 * Search-as-you-type suggestions from LocationIQ, called only from the server
 * so the key never reaches the browser. Only the typed text is sent.
 * Free plan terms: 2 requests a second, 5,000 a day, answers may be kept for
 * up to 48 hours, and a visible "Search by LocationIQ.com" link.
 * Without LOCATIONIQ_API_KEY this is off and the field searches on blur.
 */
const ENDPOINT = process.env.LOCATIONIQ_ENDPOINT ?? "https://api.locationiq.com/v1/autocomplete";
const KEEP_MS = 47 * 60 * 60 * 1000;
const GAP_MS = 550;

export const suggestionsEnabled = () => Boolean(process.env.LOCATIONIQ_API_KEY);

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

const cache = new Map<string, { at: number; places: Place[] }>();
let next = 0;

/** Suggestions for partly typed text; null when off or the service fails. */
export async function suggestPlaces(text: string): Promise<Place[] | null> {
  const key = process.env.LOCATIONIQ_API_KEY;
  if (!key) return null;
  const query = text.trim().toLowerCase().slice(0, 120);
  if (query.length < 2) return [];

  const hit = cache.get(query);
  if (hit && Date.now() - hit.at < KEEP_MS) return hit.places;

  // At most one request every GAP_MS from this server instance.
  const wait = Math.max(0, next - Date.now());
  next = Math.max(next, Date.now()) + GAP_MS;
  if (wait > 2000) return null; // Too busy: the field falls back to search on blur.
  if (wait) await new Promise((done) => setTimeout(done, wait));

  const params = new URLSearchParams({
    key,
    q: query,
    limit: "8",
    "accept-language": "en",
    dedupe: "1",
  });
  try {
    const response = await fetch(`${ENDPOINT}?${params}`, {
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    // 404 is LocationIQ's "no matches".
    if (response.status === 404) return remember(query, []);
    if (!response.ok) {
      logEvent("place_suggest_failed", { status: response.status });
      return null;
    }
    return remember(query, parseSuggestions(await response.json()).slice(0, 6));
  } catch (error) {
    logEvent("place_suggest_failed", {
      status: error instanceof Error && error.name === "TimeoutError" ? "timeout" : "error",
    });
    return null;
  }
}

function remember(query: string, places: Place[]) {
  if (cache.size >= 1000) cache.clear();
  cache.set(query, { at: Date.now(), places });
  return places;
}
