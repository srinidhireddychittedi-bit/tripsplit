"use client";

import { Button } from "@/components/ui/button";
import { MapPinPlus } from "lucide-react";

/** Opens the route's "Add a stop" form and brings it into view. */
export function AddStopLink() {
  return (
    <Button
      variant="outline"
      onClick={() => {
        const form = document.getElementById("add-stop") as HTMLDetailsElement | null;
        if (!form) return;
        form.open = true;
        form.scrollIntoView({ behavior: "smooth", block: "start" });
        form.querySelector<HTMLInputElement>('input[name="name"]')?.focus({ preventScroll: true });
      }}
    >
      <MapPinPlus aria-hidden /> Add a stop
    </Button>
  );
}
