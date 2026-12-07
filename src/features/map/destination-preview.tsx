"use client";

import { Monkey } from "@/components/travel/monkey";
import { useEffect, useState } from "react";
import { locatePlace } from "./actions";
import { Globe } from "./globe";
import { MapCredit } from "./map-credit";
import { preciseName, type Place } from "./places";

type Found = { name: string; matches: Place[] | null };

function useLookup(name: string) {
  const [found, setFound] = useState<Found | null>(null);
  useEffect(() => {
    if (name.length < 2) return;
    let current = true;
    locatePlace(name)
      .catch(() => null)
      .then((matches) => current && setFound({ name, matches }));
    return () => {
      current = false;
    };
  }, [name]);
  return {
    loading: name.length >= 2 && found?.name !== name,
    matches: found?.name === name ? found.matches : null,
    asked: name.length >= 2 && found?.name === name,
  };
}

/**
 * Shows the places typed into the new-trip form. `onPick` rewrites a field when
 * a name matched more than one region, so the app never settles it silently.
 */
export function DestinationPreview({
  origin,
  destination,
  onPick,
}: {
  origin: string;
  destination: string;
  onPick: (field: "origin" | "destination", name: string) => void;
}) {
  const from = useLookup(origin);
  const to = useLookup(destination);
  const fields = [
    ["origin", origin, from],
    ["destination", destination, to],
  ] as const;
  const stops = fields.flatMap(([, , result]) => (result.matches?.[0] ? [result.matches[0]] : []));

  if (origin.length < 2 && destination.length < 2) return null;

  return (
    <div
      aria-live="polite"
      className="grid gap-2 rounded-3xl bg-gradient-to-b from-sky/40 to-lavender/30 p-3 animate-in fade-in zoom-in-95"
    >
      {stops.length > 0 && <Globe stops={stops} />}
      {(from.loading || to.loading) && (
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Monkey hop className="h-10" /> Looking up the map…
        </p>
      )}
      {fields.map(([field, name, result]) => {
        if (!result.asked) return null;
        const [best, ...others] = result.matches ?? [];
        return (
          <p key={field} className="text-center text-xs">
            {best ? (
              <>
                <span className="font-semibold">{best.name}</span>
                {best.region && `, ${best.region}`}
                {others.length > 0 && <span className="text-muted-foreground"> · or </span>}
                {others.slice(0, 2).map((place) => (
                  <button
                    key={place.region}
                    type="button"
                    onClick={() => onPick(field, preciseName(place))}
                    className="mx-0.5 rounded-full border bg-card px-2 py-0.5 underline-offset-2 hover:underline"
                  >
                    {preciseName(place)}
                  </button>
                ))}
              </>
            ) : (
              <span className="text-muted-foreground">
                {result.matches
                  ? `We could not find “${name}” on the map. You can still use it.`
                  : "The map is not answering. You can still create the trip."}
              </span>
            )}
          </p>
        );
      })}
      {stops.length > 0 && <MapCredit />}
    </div>
  );
}
