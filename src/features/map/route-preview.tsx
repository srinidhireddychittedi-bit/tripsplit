"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Journey } from "./journey";
import { placeFor } from "./places";
import { usePlaces, type Found } from "./places-provider";
import { MapCredit } from "./map-credit";
import { RouteSketch } from "./route-sketch";

type Stop = { name: string; mode: string | null };

function Preview({ route }: { route: Stop[] }) {
  const answers = usePlaces();
  const found: Found[] = route.map((stop) => answers[stop.name]);
  const waiting = found.filter((f) => f === undefined).length;
  if (waiting === route.length) {
    return (
      <div className="grid gap-3" aria-busy="true">
        <span className="sr-only">Finding your places…</span>
        <Skeleton className="aspect-[18/13] w-full" />
        <Skeleton className="mx-auto h-9 w-44 rounded-full" />
      </div>
    );
  }
  const located = route.map((stop, i) => ({
    stop,
    i,
    place: placeFor(stop.name, found[i] ?? null),
  }));
  const placed = located.flatMap(({ place, i }) =>
    place ? [{ ...place, i }] : [],
  );
  // A leg keeps its travel mode only when both of its ends are on the map and
  // next to each other in the itinerary.
  const stops = placed.map((place, n) => ({
    ...place,
    order: place.i + 1,
    mode: placed[n + 1]?.i === place.i + 1 ? route[place.i].mode : null,
  }));
  // Still being looked up: neither drawn nor listed as missing yet.
  const unmapped = located.filter(({ place, i }) => !place && found[i] !== undefined);

  return (
    <>
      {stops.length > 0 ? (
        <>
          <Journey stops={stops}>
            <RouteSketch stops={stops} />
          </Journey>
          <ol className="flex flex-wrap justify-center gap-2 text-xs">
            {stops.map((stop) => (
              <li
                key={`${stop.order}-${stop.name}`}
                className="rounded-full bg-secondary px-3 py-1"
              >
                <span className="font-semibold">
                  {stop.order}. {stop.name}
                </span>
                {stop.region && (
                  <span className="text-muted-foreground">
                    {" "}
                    · {stop.region}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className="text-center text-sm text-muted-foreground">
          {waiting > 0
            ? "Finding your places…"
            : found.every((places) => places === null)
            ? "The map service is not answering right now. Your itinerary is unaffected; the map will appear on a later visit."
            : "None of these stops is on the map yet, so there is nothing to draw. The itinerary below has them all."}
        </p>
      )}
      {waiting > 0 && stops.length > 0 && (
        <p className="text-center text-xs text-muted-foreground" aria-live="polite">
          Finding {waiting} more place{waiting === 1 ? "" : "s"}…
        </p>
      )}
      {unmapped.length > 0 && (
        <Unmapped stops={unmapped} route={route} failed={found} />
      )}
      {stops.length > 0 && (
        <p className="text-center text-xs text-muted-foreground">
          Wrong place? Edit the stop and pick the right one from the list.
        </p>
      )}
      {stops.length > 0 && <MapCredit />}
    </>
  );
}

/**
 * Stops with no map position, in itinerary order, each placed in words between
 * its neighbours. A custom place is never given a made-up position.
 */
function Unmapped({
  stops,
  route,
  failed,
}: {
  stops: { stop: Stop; i: number }[];
  route: Stop[];
  failed: Found[];
}) {
  const where = (i: number) => {
    const before = route[i - 1]?.name;
    const after = route[i + 1]?.name;
    if (before && after) return `between ${before} and ${after}`;
    if (after) return `the start, before ${after}`;
    if (before) return `the end, after ${before}`;
    return "the only stop";
  };
  return (
    <div className="grid gap-2 rounded-xl border border-dashed p-3">
      <p className="eyebrow">Not on the map</p>
      <ol className="grid gap-1.5 text-sm">
        {stops.map(({ stop, i }) => (
          <li key={`${i}-${stop.name}`} className="flex items-start gap-2">
            <span className="grid size-6 shrink-0 place-items-center rounded-full border border-dashed border-coral text-xs font-semibold text-coral">
              {i + 1}
            </span>
            <span>
              <span className="font-medium">{stop.name}</span>
              <span className="block text-xs text-muted-foreground">
                {failed[i] === null
                  ? "Map lookup slow or unavailable; try again shortly"
                  : "Custom place"}{" "}
                · {where(i)}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * The trip's stops on a drawn map and the globe. Places are looked up in the
 * browser after the page has loaded (see PlacesProvider), so the page never
 * waits for the lookup service.
 */
export function RoutePreview({ route }: { route: Stop[] }) {
  return (
    <Card className="self-start">
      <CardHeader className="pb-2">
        <h2 className="text-primary">Your journey</h2>
      </CardHeader>
      <CardContent className="grid gap-3">
        <Preview route={route} />
      </CardContent>
    </Card>
  );
}
