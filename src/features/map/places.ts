import { z } from "zod";

export type Place = {
  /** Short name as the map labels it. */
  name: string;
  /** Region and country, so people can see which place was matched. */
  region: string;
  lat: number;
  lon: number;
};

const result = z.object({
  name: z.string().default(""),
  display_name: z.string(),
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  address: z
    .object({ state: z.string().optional(), country: z.string().optional() })
    .default({}),
  category: z.string().optional(),
});

/**
 * Kinds of result that are never a trip stop: a café, a shop or a house that
 * happens to share a name would otherwise put a custom place like
 * "Auntie's House" on the wrong side of the world.
 */
const NOT_A_PLACE = new Set([
  "amenity",
  "building",
  "craft",
  "emergency",
  "healthcare",
  "highway",
  "man_made",
  "office",
  "power",
  "shop",
]);

/** Reads the lookup service's reply, keeping one match per region. */
export function parsePlaces(body: unknown): Place[] {
  const list = z.array(z.unknown()).safeParse(body);
  if (!list.success) return [];
  const places = new Map<string, Place>();
  for (const item of list.data) {
    const parsed = result.safeParse(item);
    if (!parsed.success) continue;
    const { name, display_name, lat, lon, address, category } = parsed.data;
    if (category && NOT_A_PLACE.has(category)) continue;
    const short = name || display_name.split(",")[0];
    const region = [
      address.state === short ? undefined : address.state,
      address.country,
    ]
      .filter(Boolean)
      .join(", ");
    if (!places.has(region)) {
      places.set(region, { name: short, region, lat, lon });
    }
  }
  return [...places.values()];
}

/** What to type so that the lookup picks this match. */
export const preciseName = (place: Place) =>
  [place.name, place.region.split(", ")[0]].filter(Boolean).join(", ");

/** Lower case, no accents or punctuation, single spaces. */
const plain = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/**
 * The match that a stop's name really names, or null for a custom place.
 * The lookup is fuzzy, so its best guess is used only when it carries the
 * stop's own name, and the region too when one was typed ("Aurangabad, Bihar").
 * A place that is not matched is never given a position on the map.
 */
export function placeFor(name: string, places: Place[] | null): Place | null {
  if (!places?.length) return null;
  const [own, region] = name.split(",").map(plain).filter(Boolean);
  if (!own) return null;
  return (
    places.find(
      (place) =>
        plain(place.name) === own &&
        (!region || place.region.split(",").map(plain).includes(region)),
    ) ?? null
  );
}
