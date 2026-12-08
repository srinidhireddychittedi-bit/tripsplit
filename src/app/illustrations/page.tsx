import { Logo } from "@/components/logo";
import { PageContainer } from "@/components/page-container";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  BusArt,
  LuggageArt,
  MapArt,
  PlaneArt,
  StampArt,
  TrainArt,
} from "@/components/travel/art";
import { Horizon } from "@/components/travel/horizon";
import { Monkey } from "@/components/travel/monkey";
import { Postmark } from "@/components/travel/postmark";
import { Vignette } from "@/components/travel/vignette";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Illustrations",
  robots: { index: false },
};

const PIECES = [
  {
    name: "Travelling companion",
    note: "Our own monkey with a sun hat and backpack.",
    used: "Home postcard stamp, empty dashboard, trip created",
    art: <Monkey hop />,
  },
  {
    name: "Plane through clouds",
    note: "Drifts along a dotted trail.",
    used: "Empty dashboard, home itinerary",
    art: <PlaneArt />,
  },
  {
    name: "Bus",
    note: "Rumbles gently on its road.",
    used: "Home itinerary",
    art: <BusArt />,
  },
  {
    name: "Train",
    note: "Puffs as it goes.",
    used: "Loading screens, home itinerary",
    art: <TrainArt />,
  },
  {
    name: "Suitcase, passport and tag",
    note: "The tag swings slowly.",
    used: "No expenses yet",
    art: <LuggageArt />,
  },
  {
    name: "Destination stamp",
    note: "Stamps itself onto the page.",
    used: "Trip created celebration",
    art: <StampArt label="Trip created" className="stamp-in" />,
  },
  {
    name: "Postmark",
    note: "A cancellation mark with the trip's start date.",
    used: "Trip cards, home postcard",
    art: <Postmark date="2026-12-04" />,
  },
  {
    name: "Folded map",
    note: "A dotted route and a floating pin.",
    used: "Home itinerary",
    art: <MapArt />,
  },
  {
    name: "Trip card scenes",
    note: "Three small scenes, one per trip, stars at night.",
    used: "Trip cards on the dashboard",
    art: (
      <div className="grid w-48 gap-1">
        {["a", "b", "c"].map((s) => (
          <div key={s} className="overflow-hidden rounded-lg">
            <Vignette seed={s} />
          </div>
        ))}
      </div>
    ),
  },
];

/** The illustration set in one place, in whichever theme is on. */
export default function IllustrationsPage() {
  return (
    <>
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <ThemeToggle />
      </header>
      <PageContainer className="grid gap-6">
        <div className="grid gap-1">
          <p className="eyebrow">The travel journal</p>
          <h1 className="text-primary">Illustrations</h1>
          <p className="max-w-xl text-muted-foreground">
            One soft editorial style, drawn in the theme&apos;s own colours so
            every piece suits light and dark. All are inline SVG: no image
            files, nothing loaded that a page does not show. Motion is slow and
            stops when reduced motion is on.
          </p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PIECES.map(({ name, note, used, art }) => (
            <li
              key={name}
              className="grid content-start gap-3 rounded-2xl border bg-card p-5 shadow-soft"
            >
              <div className="grid h-36 place-items-center rounded-xl bg-muted/60">
                {art}
              </div>
              <div className="grid gap-1">
                <h2 className="text-xl">{name}</h2>
                <p className="text-sm text-muted-foreground">{note}</p>
                <p className="text-xs">
                  <span className="font-semibold">Used in:</span> {used}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </PageContainer>
      <Horizon />
    </>
  );
}
