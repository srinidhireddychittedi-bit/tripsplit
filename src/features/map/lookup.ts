import { unstable_cache } from "next/cache";
import { logEvent } from "@/server/log";
import { parsePlaces, type Place } from "./places";

/**
 * Place names to coordinates, from OpenStreetMap's Nominatim service. Only the
 * typed name is sent. Its usage policy asks for caching, an identifying user
 * agent and at most one request a second, and forbids search-as-you-type.
 */
const ENDPOINT = "https://nominatim.openstreetmap.org/search";
const GAP_MS = 1100;

// On globalThis: route handlers and server actions are bundled separately, and
// must share one cache within a server process.
const shared = globalThis as typeof globalThis & {
  __placeCache?: Map<string, Promise<Place[] | null>>;
  __placesServed?: Set<string>;
  __placeQueue?: Promise<unknown>;
};
const cache: Map<string, Promise<Place[] | null>> = (shared.__placeCache ??= new Map());

/**
 * Matches this server has handed out, from either lookup. A picked place is
 * remembered only if it is one of these, so a form cannot plant a made-up
 * position for a name that other people's maps would then show.
 */
const served = (shared.__placesServed ??= new Set<string>());
const placeKey = (p: Place) => `${p.name}|${p.region}|${p.lat.toFixed(5)}|${p.lon.toFixed(5)}`;
export function markServed(places: Place[] | null) {
  if (served.size >= 5000) served.clear();
  for (const p of places ?? []) served.add(placeKey(p));
  return places;
}

/** Throws when the service does not answer, so a failure is never cached. */
async function request(query: string): Promise<Place[]> {
  const params = new URLSearchParams({
    q: query,
    format: "jsonv2",
    limit: "4",
    addressdetails: "1",
    "accept-language": "en",
  });
  const response = await fetch(`${ENDPOINT}?${params}`, {
    headers: { "User-Agent": "trip-planner-web/1.0" },
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (!response.ok) {
    // The status only: the place name stays out of the logs.
    logEvent("place_lookup_failed", { status: response.status });
    throw new Error(`Lookup failed: ${response.status}`);
  }
  return parsePlaces(await response.json());
}

/** One request at a time, spaced out. Cached answers never come through here. */
function inTurn(query: string): Promise<Place[]> {
  // One queue per server process, so the service's one-a-second limit holds.
  const found = (shared.__placeQueue ?? Promise.resolve()).then(() => request(query));
  shared.__placeQueue = found
    .catch(() => {})
    .then(() => new Promise((done) => setTimeout(done, GAP_MS)));
  return found;
}

// Shared by all server instances, unlike the map above.
const remembered = unstable_cache(inTurn, ["place-search"], {
  revalidate: 60 * 60 * 24 * 30,
});

/** Best match first; empty when unknown; null when the service did not answer. */
export function searchPlaces(name: string): Promise<Place[] | null> {
  const query = name.trim().toLowerCase().slice(0, 120);
  if (!query) return Promise.resolve([]);

  let found = cache.get(query);
  if (!found) {
    found = remembered(query).then(markServed).catch((error: unknown) => {
      if (error instanceof Error && error.name === "TimeoutError") {
        logEvent("place_lookup_failed", { status: "timeout" });
      }
      return null;
    });
    if (cache.size >= 500) cache.clear();
    cache.set(query, found);
    // A failure is not an answer, so ask again next time.
    found.then((places) => places === null && cache.delete(query));
  }
  return found;
}

/**
 * Records the place someone picked for a stop name, so the map shows it at once
 * instead of looking the name up again. Only a match the lookup service itself
 * returned is accepted (see pickedPlace); nothing is ever made up.
 */
export function rememberPlace(name: string, place: Place) {
  const query = name.trim().toLowerCase().slice(0, 120);
  if (!query || !served.has(placeKey(place))) return;
  if (cache.size >= 500) cache.clear();
  cache.set(query, Promise.resolve([place]));
}
