import { parsePlaces, type Place } from "./places";

/**
 * Place names to coordinates, from OpenStreetMap's Nominatim service. Only the
 * typed name is sent. Its usage policy asks for caching, an identifying user
 * agent and at most one request a second, and forbids search-as-you-type.
 */
const ENDPOINT = "https://nominatim.openstreetmap.org/search";
const GAP_MS = 1100;

const cache = new Map<string, Promise<Place[] | null>>();
let queue: Promise<unknown> = Promise.resolve();

async function request(query: string): Promise<Place[] | null> {
  const params = new URLSearchParams({
    q: query,
    format: "jsonv2",
    limit: "4",
    addressdetails: "1",
    "accept-language": "en",
  });
  try {
    const response = await fetch(`${ENDPOINT}?${params}`, {
      headers: { "User-Agent": "trip-planner-web/1.0" },
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 60 * 60 * 24 * 30 },
    });
    return response.ok ? parsePlaces(await response.json()) : null;
  } catch {
    return null;
  }
}

/** Best match first; empty when unknown; null when the service did not answer. */
export function searchPlaces(name: string): Promise<Place[] | null> {
  const query = name.trim().toLowerCase().slice(0, 120);
  if (!query) return Promise.resolve([]);

  let found = cache.get(query);
  if (!found) {
    const turn = queue;
    found = turn.then(() => request(query));
    queue = found.then(() => new Promise((done) => setTimeout(done, GAP_MS)));
    if (cache.size >= 500) cache.clear();
    cache.set(query, found);
    // A failure is not an answer, so ask again next time.
    found.then((places) => places === null && cache.delete(query));
  }
  return found;
}
