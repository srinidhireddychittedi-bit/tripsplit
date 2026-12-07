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
  address: z.object({ state: z.string().optional(), country: z.string().optional() }).default({}),
});

/** Reads the lookup service's reply, keeping one match per region. */
export function parsePlaces(body: unknown): Place[] {
  const list = z.array(z.unknown()).safeParse(body);
  if (!list.success) return [];
  const places = new Map<string, Place>();
  for (const item of list.data) {
    const parsed = result.safeParse(item);
    if (!parsed.success) continue;
    const { name, display_name, lat, lon, address } = parsed.data;
    const short = name || display_name.split(",")[0];
    const region = [address.state === short ? undefined : address.state, address.country]
      .filter(Boolean)
      .join(", ");
    if (!places.has(region)) places.set(region, { name: short, region, lat, lon });
  }
  return [...places.values()];
}

/** What to type so that the lookup picks this match. */
export const preciseName = (place: Place) =>
  [place.name, place.region.split(", ")[0]].filter(Boolean).join(", ");
