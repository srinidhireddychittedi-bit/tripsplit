"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Check, Loader2, MapPin, PenLine, Search } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { locatePlace } from "./actions";
import { preciseName, type Place } from "./places";

type Lookup =
  | { state: "idle" }
  | { state: "loading"; query: string }
  | { state: "found"; query: string; places: Place[] }
  | { state: "failed"; query: string };

/**
 * A place name with explicit confirmation. The name is looked up when the field
 * is left or Enter is pressed (the lookup service forbids search-as-you-type),
 * matches are listed with region and country, and nothing is chosen until the
 * person picks one. Any name can also be kept as a custom place ("Auntie's
 * House"): it is saved as typed and listed beside the map, never placed on it.
 */
export function PlaceField({
  name,
  label,
  defaultValue = "",
  placeholder,
  required,
  onChosen,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
  onChosen?: (place: Place | null) => void;
}) {
  const id = useId();
  const [text, setText] = useState(defaultValue);
  const [lookup, setLookup] = useState<Lookup>({ state: "idle" });
  const [chosen, setChosen] = useState<Place | null>(null);
  const [custom, setCustom] = useState(false);
  const asked = useRef(defaultValue.trim().toLowerCase());

  const find = (force = false) => {
    const query = text.trim();
    if (query.length < 2) return;
    if (!force && query.toLowerCase() === asked.current) return;
    asked.current = query.toLowerCase();
    setLookup({ state: "loading", query });
    locatePlace(query)
      .catch(() => null)
      .then((places) => {
        if (asked.current !== query.toLowerCase()) return;
        setLookup(
          places
            ? { state: "found", query, places }
            : { state: "failed", query },
        );
      });
  };

  const keepAsTyped = () => {
    setChosen(null);
    setCustom(true);
    asked.current = text.trim().toLowerCase();
    setLookup({ state: "idle" });
    onChosen?.(null);
  };

  const choose = (place: Place) => {
    setCustom(false);
    setChosen(place);
    setText(preciseName(place));
    asked.current = preciseName(place).toLowerCase();
    setLookup({ state: "idle" });
    onChosen?.(place);
  };

  // A changed name must be settled before saving: a picked match, or kept on
  // purpose as a custom place. Saved as typed when the map finds nothing or is
  // not answering, so a stop is never blocked or silently dropped.
  const input = useRef<HTMLInputElement>(null);
  const typed = text.trim().toLowerCase();
  const unsettled =
    typed !== "" &&
    typed !== defaultValue.trim().toLowerCase() &&
    !chosen &&
    !custom &&
    !(
      lookup.state !== "idle" &&
      lookup.state !== "loading" &&
      lookup.query.toLowerCase() === typed &&
      (lookup.state === "failed" || lookup.places.length === 0)
    );
  useEffect(() => {
    input.current?.setCustomValidity(
      unsettled
        ? "Pick a place from the list, or keep it as a custom place."
        : "",
    );
  }, [unsettled]);

  const listId = `${id}-matches`;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          ref={input}
          id={id}
          name={name}
          value={text}
          required={required}
          maxLength={120}
          placeholder={placeholder}
          autoComplete="off"
          aria-describedby={listId}
          className="pr-10"
          onChange={(e) => {
            setText(e.target.value);
            setCustom(false);
            if (chosen) {
              setChosen(null);
              onChosen?.(null);
            }
          }}
          onBlur={() => find()}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              find(true);
            }
          }}
        />
        <button
          type="button"
          onClick={() => find(true)}
          aria-label={`Find ${label.toLowerCase()} on the map`}
          className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted-foreground transition-colors hover:text-foreground"
        >
          {lookup.state === "loading" ? (
            <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden />
          ) : chosen ? (
            <Check className="size-4 text-coral" aria-hidden />
          ) : custom ? (
            <PenLine className="size-4 text-coral" aria-hidden />
          ) : (
            <Search className="size-4" aria-hidden />
          )}
        </button>
      </div>
      <div id={listId} aria-live="polite" className="empty:hidden">
        {chosen && (
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="size-3 text-coral" aria-hidden />
            On the map: {chosen.name}
            {chosen.region && `, ${chosen.region}`}
          </p>
        )}
        {custom && (
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <PenLine className="size-3 text-coral" aria-hidden />
            Kept as typed. If the map does not know it, it is listed beside the map.
          </p>
        )}
        {lookup.state === "found" && lookup.places.length > 0 && (
          <div className="grid gap-1 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1">
            <p className="text-xs text-muted-foreground">
              {lookup.places.length > 1
                ? "Which one do you mean?"
                : "Is this the place?"}
            </p>
            <ul className="grid gap-1">
              {lookup.places.map((place) => (
                <li key={`${place.lat},${place.lon}`}>
                  <button
                    type="button"
                    onClick={() => choose(place)}
                    className={cn(
                      "flex w-full items-start gap-2 rounded-xl border bg-card px-3 py-2 text-left text-sm",
                      "transition-[background-color,transform] hover:bg-accent active:scale-[0.99]",
                    )}
                  >
                    <MapPin
                      className="mt-0.5 size-4 shrink-0 text-coral"
                      aria-hidden
                    />
                    <span>
                      <span className="font-medium">{place.name}</span>
                      {place.region && (
                        <span className="block text-xs text-muted-foreground">
                          {place.region}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={keepAsTyped}
                  className="flex w-full items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-left text-sm transition-[background-color,transform] hover:bg-accent active:scale-[0.99]"
                >
                  <PenLine className="size-4 shrink-0 text-coral" aria-hidden />
                  <span>
                    None of these: keep “{lookup.query}” as a custom place
                  </span>
                </button>
              </li>
            </ul>
          </div>
        )}
        {lookup.state === "found" && lookup.places.length === 0 && (
          <p className="text-xs text-muted-foreground">
            “{lookup.query}” is not on the map, so it will be saved as a custom
            place and listed beside the map.
          </p>
        )}
        {lookup.state === "failed" && (
          <p className="text-xs text-muted-foreground">
            The map is not answering right now. The name will be saved as typed.
          </p>
        )}
      </div>
    </div>
  );
}
