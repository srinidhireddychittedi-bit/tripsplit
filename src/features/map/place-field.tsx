"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Check, Loader2, MapPin, PenLine, Search } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { locatePlace, suggestPlace } from "./actions";
import { preciseName, type Place } from "./places";

type Lookup =
  | { state: "idle" }
  | { state: "loading"; query: string }
  | { state: "found"; query: string; places: Place[]; live?: "locationiq" | "photon" }
  | { state: "failed"; query: string };

const PAUSE_MS = 350;

/**
 * A place name with explicit confirmation. Suggestions appear while typing
 * (LocationIQ with a key, otherwise Photon); if neither answers, the name is
 * looked up when the field is left or Enter is pressed,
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
  const [active, setActive] = useState(-1);
  const [suggesting, setSuggesting] = useState(false);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(0);

  // Suggestions while typing, after a short pause. Only the newest answer is
  // shown; older ones that arrive late are ignored.
  const suggest = (value: string) => {
    clearTimeout(typing.current);
    const query = value.trim();
    if (query.length < 2) return;
    typing.current = setTimeout(() => {
      const ticket = ++latest.current;
      setSuggesting(true);
      suggestPlace(query)
        .catch(() => null)
        .then((answer) => {
          if (ticket !== latest.current) return;
          setSuggesting(false);
          if (!answer?.places) return;
          asked.current = query.toLowerCase();
          setActive(-1);
          setLookup({ state: "found", query, places: answer.places, live: answer.source });
        });
    }, PAUSE_MS);
  };
  useEffect(() => () => clearTimeout(typing.current), []);

  const find = (force = false) => {
    const query = text.trim();
    if (query.length < 2) return;
    if (!force && query.toLowerCase() === asked.current) return;
    asked.current = query.toLowerCase();
    clearTimeout(typing.current);
    latest.current++;
    setSuggesting(false);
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
    clearTimeout(typing.current);
    latest.current++;
    setSuggesting(false);
    setChosen(null);
    setCustom(true);
    asked.current = text.trim().toLowerCase();
    setLookup({ state: "idle" });
    onChosen?.(null);
  };

  const choose = (place: Place) => {
    clearTimeout(typing.current);
    latest.current++;
    setSuggesting(false);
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
  const options = lookup.state === "found" ? lookup.places : [];
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        {chosen && (
          <input
            type="hidden"
            name={`${name}:place`}
            value={JSON.stringify(chosen)}
          />
        )}
        <Input
          ref={input}
          id={id}
          name={name}
          value={text}
          required={required}
          maxLength={120}
          placeholder={placeholder}
          autoComplete="off"
          className="pr-10"
          onChange={(e) => {
            setText(e.target.value);
            setCustom(false);
            suggest(e.target.value);
            if (chosen) {
              setChosen(null);
              onChosen?.(null);
            }
          }}
          onBlur={() => find()}
          role="combobox"
          aria-expanded={options.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              if (!options.length) return;
              e.preventDefault();
              const step = e.key === "ArrowDown" ? 1 : -1;
              setActive((i) => (i + step + options.length + 1) % (options.length + 1));
            } else if (e.key === "Escape" && lookup.state === "found") {
              setLookup({ state: "idle" });
              setActive(-1);
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (active >= 0 && active < options.length) choose(options[active]);
              else if (active === options.length && options.length) keepAsTyped();
              else find(true);
            }
          }}
        />
        <button
          type="button"
          onClick={() => find(true)}
          aria-label={`Find ${label.toLowerCase()} on the map`}
          className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted-foreground transition-colors hover:text-foreground"
        >
          {lookup.state === "loading" || suggesting ? (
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
              {lookup.places.map((place, i) => (
                <li key={`${place.lat},${place.lon}`}>
                  <button
                    type="button"
                    id={`${listId}-${i}`}
                    tabIndex={-1}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(place)}
                    className={cn(
                      "flex w-full items-start gap-2 rounded-xl border bg-card px-3 py-2 text-left text-sm",
                      i === active && "bg-accent ring-2 ring-ring",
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
                  id={`${listId}-${lookup.places.length}`}
                  tabIndex={-1}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={keepAsTyped}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-left text-sm transition-[background-color,transform] hover:bg-accent active:scale-[0.99]",
                    active === lookup.places.length && "bg-accent ring-2 ring-ring",
                  )}
                >
                  <PenLine className="size-4 shrink-0 text-coral" aria-hidden />
                  <span>
                    None of these: keep “{lookup.query}” as a custom place
                  </span>
                </button>
              </li>
            </ul>
            {lookup.live && <Attribution source={lookup.live} />}
          </div>
        )}
        {lookup.state === "found" && lookup.places.length === 0 && (
          <p className="text-xs text-muted-foreground">
            No matches for “{lookup.query}”. Keep typing, or save it as is: it
            will be a custom place, listed beside the map.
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

/** Credit for the suggestions, as each provider asks. */
function Attribution({ source }: { source: "locationiq" | "photon" }) {
  return (
    <p className="text-[0.7rem] text-muted-foreground">
      {source === "locationiq" ? (
        <a href="https://locationiq.com" target="_blank" rel="noopener noreferrer" className="underline">
          Search by LocationIQ.com
        </a>
      ) : (
        <a href="https://photon.komoot.io" target="_blank" rel="noopener noreferrer" className="underline">
          Search by Photon
        </a>
      )}{" "}
      · © OpenStreetMap contributors
    </p>
  );
}
