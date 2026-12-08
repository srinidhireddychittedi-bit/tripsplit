import { z } from "zod";
import { rememberPlace } from "./lookup";

const picked = z.object({
  name: z.string().trim().min(1).max(120),
  region: z.string().max(200),
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});

/**
 * The place a person picked in a PlaceField, sent beside the typed name as
 * `<field>:place`. Remembered for that name so the map needs no second lookup.
 * Ignored if missing or malformed; the name is then looked up as before.
 */
export function rememberPicked(form: FormData, field: string, savedName: string) {
  const raw = form.get(`${field}:place`);
  if (typeof raw !== "string" || !raw) return;
  try {
    const place = picked.safeParse(JSON.parse(raw));
    if (place.success) rememberPlace(savedName, place.data);
  } catch {
    // Not JSON: ignore.
  }
}
