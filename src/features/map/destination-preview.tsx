"use client";

import { LazyGlobe } from "./lazy-globe";
import { MapCredit } from "./map-credit";
import type { Place } from "./places";

/**
 * The places chosen in the new-trip form, on the globe. Only places the person
 * picked from the lookup are drawn; a typed name alone never gets coordinates.
 */
export function DestinationPreview({
  origin,
  destination,
}: {
  origin: Place | null;
  destination: Place | null;
}) {
  const stops = [origin, destination].filter((p): p is Place => p !== null);
  if (!stops.length) return null;

  return (
    <div className="grid gap-2 rounded-2xl bg-sky/40 p-3 motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95">
      <LazyGlobe stops={stops} />
      {stops.length === 1 && (
        <p className="text-center text-xs text-muted-foreground">
          Choose the other end of the trip to see the route.
        </p>
      )}
      <MapCredit />
    </div>
  );
}
