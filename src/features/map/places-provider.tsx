"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { Place } from "./places";

/** undefined: still looking; null: the service did not answer; []: unknown. */
export type Found = Place[] | null | undefined;

const PlacesContext = createContext<Record<string, Found>>({});

const WAIT_MS = 10_000;

async function look(name: string): Promise<Place[] | null> {
  try {
    const response = await fetch(`/api/place?q=${encodeURIComponent(name)}`, {
      signal: AbortSignal.timeout(WAIT_MS),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { places: Place[] | null };
    return body.places;
  } catch {
    return null;
  }
}

/**
 * Looks up the trip's stop names after the page has loaded, all at once, and
 * shares the answers with the map and the itinerary. Each answer is shown as
 * soon as it arrives, so known places appear at once.
 */
export function PlacesProvider({ names, children }: { names: string[]; children: React.ReactNode }) {
  const [found, setFound] = useState<Record<string, Found>>({});
  const key = [...new Set(names)].join("\n");

  useEffect(() => {
    let live = true;
    for (const name of key.split("\n").filter(Boolean)) {
      look(name).then((places) => {
        if (live) setFound((current) => ({ ...current, [name]: places }));
      });
    }
    return () => {
      live = false;
    };
  }, [key]);

  return <PlacesContext.Provider value={found}>{children}</PlacesContext.Provider>;
}

export const usePlaces = () => useContext(PlacesContext);
