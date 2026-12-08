"use client";

import { MapPin, PenLine } from "lucide-react";
import { placeFor } from "./places";
import { usePlaces } from "./places-provider";

/**
 * Under a stop's name in the itinerary: where it is, or that it is a custom
 * place. Shares the map's lookup, so it costs no extra request. Says nothing
 * while looking or while the lookup service is unavailable.
 */
export function StopPlace({ name }: { name: string }) {
  const found = usePlaces()[name];
  if (!found) return null;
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
