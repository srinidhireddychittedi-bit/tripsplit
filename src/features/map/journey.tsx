"use client";

import { Button } from "@/components/ui/button";
import { Globe2, Map } from "lucide-react";
import { useState } from "react";
import type { GlobeStop } from "./globe";
import { LazyGlobe } from "./lazy-globe";

/** Shows the drawn route, and swaps in the animated globe when asked. */
export function Journey({
  stops,
  children,
}: {
  stops: GlobeStop[];
  children: React.ReactNode;
}) {
  const [flying, setFlying] = useState(false);

  return (
    <div className="grid gap-3">
      {flying ? <LazyGlobe stops={stops} /> : children}
      <Button
        type="button"
        variant="outline"
        className="justify-self-center"
        aria-pressed={flying}
        onClick={() => setFlying(!flying)}
      >
        {flying ? <Map aria-hidden /> : <Globe2 aria-hidden />}
        {flying ? "Back to the drawing" : "Watch the journey"}
      </Button>
    </div>
  );
}
