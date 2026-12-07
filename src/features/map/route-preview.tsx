import { Monkey } from "@/components/travel/monkey";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Suspense } from "react";
import { Globe } from "./globe";
import { searchPlaces } from "./lookup";
import { MapCredit } from "./map-credit";

type Stop = { name: string; mode: string | null };

async function Preview({ route }: { route: Stop[] }) {
  const names = route.map((stop) => stop.name);
  const found = await Promise.all(names.map(searchPlaces));
  const placed = found.flatMap((matches, i) => (matches?.[0] ? [{ ...matches[0], i }] : []));
  // A leg keeps its travel mode only when both of its ends are on the map.
  const stops = placed.map((place, n) => ({
    ...place,
    mode: placed[n + 1]?.i === place.i + 1 ? route[place.i].mode : null,
  }));
  const missing = names.filter((_, i) => !found[i]?.length);

  if (stops.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        The map is not available for these stops right now. Your route is unaffected.
      </p>
    );
  }

  return (
    <>
      <Globe stops={stops} />
      <ol className="flex flex-wrap justify-center gap-2 text-xs">
        {stops.map((stop, i) => (
          <li key={`${i}-${stop.name}`} className="rounded-full bg-secondary px-3 py-1">
            <span className="font-semibold">
              {i + 1}. {stop.name}
            </span>
            {stop.region && <span className="text-muted-foreground"> · {stop.region}</span>}
          </li>
        ))}
      </ol>
      <p className="text-center text-xs text-muted-foreground">
        Wrong place? Add the state or country to the stop&apos;s name, like “Manali, Himachal Pradesh”.
      </p>
      {missing.length > 0 && (
        <p className="text-center text-xs text-muted-foreground">
          Not on the map: {missing.join(", ")}.
        </p>
      )}
      <MapCredit />
    </>
  );
}

/** The trip's stops on the globe. The rest of the page does not wait for it. */
export function RoutePreview({ route }: { route: Stop[] }) {
  return (
    <Card className="self-start">
      <CardHeader className="pb-2">
        <h2 className="font-semibold text-primary">Your journey</h2>
      </CardHeader>
      <CardContent className="grid gap-3">
        <Suspense
          fallback={
            <div className="grid justify-items-center gap-2 py-8">
              <Monkey hop />
              <p className="text-sm text-muted-foreground">Finding your places…</p>
            </div>
          }
        >
          <Preview route={route} />
        </Suspense>
      </CardContent>
    </Card>
  );
}
