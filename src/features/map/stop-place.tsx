import { MapPin, PenLine } from "lucide-react";
import { searchPlaces } from "./lookup";
import { placeFor } from "./places";

/**
 * Under a stop's name in the itinerary: where it is, or that it is a custom
 * place. Uses the same cached lookup as the map, so it costs no extra request.
 * Says nothing while the lookup service is unavailable.
 */
export async function StopPlace({ name }: { name: string }) {
  const found = await searchPlaces(name);
  if (found === null) return null;
  const place = placeFor(name, found);
  return place ? (
    <p className="flex items-center gap-1 text-xs text-muted-foreground">
      <MapPin className="size-3 text-coral" aria-hidden />
      {place.region || place.name}
    </p>
  ) : (
    <p className="flex items-center gap-1 text-xs text-muted-foreground">
      <PenLine className="size-3 text-coral" aria-hidden />
      Custom place · not on the map
    </p>
  );
}
