import { Logo } from "@/components/logo";
import { PageContainer } from "@/components/page-container";
import { SetupNotice } from "@/components/setup-notice";
import { BusArt, MapArt, PlaneArt, TrainArt } from "@/components/travel/art";
import { Horizon } from "@/components/travel/horizon";
import { Monkey } from "@/components/travel/monkey";
import { Postmark } from "@/components/travel/postmark";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { DemoButton } from "@/features/auth/demo-button";
import { TransferRow } from "@/features/balances/transfer-row";
import { Journey } from "@/features/map/journey";
import { MapCredit } from "@/features/map/map-credit";
import { RouteSketch } from "@/features/map/route-sketch";
import { CalendarClock, Globe2, Scale, ShieldCheck, Split, UserRoundPlus } from "lucide-react";
import Link from "next/link";

// The demo trip's route, with coordinates from OpenStreetMap.
const SAMPLE_ROUTE = [
  { name: "Delhi", lat: 28.6328, lon: 77.2198, mode: "train" },
  { name: "Jaipur", lat: 26.9155, lon: 75.819, mode: "car_cab" },
  { name: "Ajmer", lat: 26.4691, lon: 74.639, mode: "car_cab" },
  { name: "Pushkar", lat: 26.4876, lon: 74.5578, mode: "bus" },
  { name: "Udaipur", lat: 24.5787, lon: 73.6863 },
];

const FEATURES = [
  { icon: Globe2, title: "A route you can see", text: "Stops found on OpenStreetMap, drawn on a globe. Places it does not know stay as you typed them." },
  { icon: UserRoundPlus, title: "Invite by link", text: "Friends join with a link. Admins manage the trip; members add costs." },
  { icon: CalendarClock, title: "Joins and leaves", text: "Someone arriving on day 4 or heading home early only shares the costs from their days." },
  { icon: Split, title: "Equal or exact", text: "Split evenly, or type each person's amount. Shares always add up to the paisa." },
  { icon: Scale, title: "Fewest payments", text: "Balances turn into a short list of who pays whom, checked before it is shown." },
  { icon: ShieldCheck, title: "Private by default", text: "Only the people on a trip can see it. Every change to who was there is recorded." },
];

// The sample trip, as the demo shows it.
const STORY = [
  { day: "Day 1", place: "Delhi → Jaipur", text: "Aman, Riya and Karan take the morning train. Aman books the hotel: ₹9,000, split three ways." },
  { day: "Day 2", place: "Jaipur", text: "Riya pays for dinner: ₹2,400, split three ways." },
  { day: "Day 4", place: "Pushkar", text: "Neha joins. Karan rents scooters for all four: ₹1,200. Neha pays nothing towards the hotel or dinner." },
  { day: "Day 4, evening", place: "Pushkar", text: "Riya heads home. Neha pays for a camel safari, split by exact amounts among the three still there." },
  { day: "Day 5", place: "Udaipur", text: "The balances are ready: three payments settle everything." },
];

const STEPS = [
  { title: "Plan", text: "Pin every stop and choose how you travel between them." },
  { title: "Collaborate", text: "Share a link. Late joiners and early leavers are welcome." },
  { title: "Track", text: "Each cost is split only among the people who shared it." },
  { title: "Settle", text: "See who pays whom, in as few payments as possible." },
];

export default function Home() {
  return (
    <>
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <Button asChild variant="ghost" size="sm">
            <Link href="/auth/login">Sign in</Link>
          </Button>
        </div>
      </header>

      <PageContainer className="grid gap-16 py-6 sm:gap-24 sm:py-12">
        <SetupNotice />
        <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
          <section className="grid justify-items-start gap-5">
            <p className="eyebrow">A shared travel journal</p>
            <h1 className="text-[2.9rem] leading-[1.04] text-primary sm:text-[4rem]">
              Plan the trip together. <em className="text-coral">Settle up</em> without the
              spreadsheet.
            </h1>
            <p className="max-w-md text-lg leading-relaxed text-muted-foreground">
              One quiet place for your group&apos;s route, its costs and who owes whom.
            </p>
            <div className="flex flex-wrap items-start gap-3 pt-1">
              <Button asChild size="lg">
                <Link href="/auth/sign-up">Start planning</Link>
              </Button>
              <DemoButton variant="outline" size="lg" />
            </div>
          </section>

          {/* A postcard from the sample trip */}
          <figure className="relative mx-auto w-full max-w-md rounded-2xl border bg-card p-3 shadow-soft sm:rotate-1">
            <div className="stamp absolute -left-2 -top-8 z-10 grid size-[4.5rem] -rotate-6 place-items-center bg-sun">
              <Monkey className="h-14" />
            </div>
            <Journey stops={SAMPLE_ROUTE}>
              <RouteSketch stops={SAMPLE_ROUTE} />
            </Journey>
            <figcaption className="mt-2 flex items-end justify-between gap-3 border-t border-dashed pt-3">
              <span>
                <span className="block font-[family-name:var(--font-display)] text-2xl italic text-primary">
                  Greetings from Rajasthan
                </span>
                <span className="text-sm text-muted-foreground">Delhi to Udaipur, five stops</span>
              </span>
              <Postmark date="2026-12-03" />
            </figcaption>
            <MapCredit />
          </figure>
        </div>

        <section aria-labelledby="how" className="grid gap-8">
          <div className="flex items-end justify-between gap-4">
            <div className="grid gap-1">
              <p className="eyebrow">The itinerary</p>
              <h2 id="how" className="text-4xl text-primary">
                From first pin to last payment
              </h2>
            </div>
            <MapArt className="hidden h-24 shrink-0 sm:block" />
          </div>
          <ol className="grid gap-8 sm:grid-cols-4 sm:gap-5">
            {STEPS.map(({ title, text }, i) => (
              <li key={title} className="grid content-start gap-2">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-coral bg-card font-semibold text-coral">
                    {i + 1}
                  </span>
                  <span className="trail flex-1" aria-hidden />
                </div>
                <h3 className="text-lg font-semibold text-primary">{title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
          <div className="flex items-end justify-center gap-6 sm:justify-between" aria-hidden>
            <BusArt className="h-16 sm:h-20" />
            <PlaneArt className="hidden h-24 sm:block" />
            <TrainArt className="h-16 sm:h-20" />
          </div>
        </section>

        <section aria-labelledby="features" className="grid gap-8">
          <div className="grid gap-1">
            <p className="eyebrow">In the bag</p>
            <h2 id="features" className="text-4xl text-primary">
              Everything a group trip needs
            </h2>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="grid content-start gap-2 rounded-xl border bg-card p-5 shadow-soft transition-transform duration-300 motion-safe:hover:-translate-y-0.5">
                <Icon aria-hidden className="size-5 text-coral" />
                <h3 className="font-semibold text-primary">{title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="story" className="grid gap-8">
          <div className="grid gap-1">
            <p className="eyebrow">A trip, told in costs</p>
            <h2 id="story" className="text-4xl text-primary">
              Five days in Rajasthan
            </h2>
            <p className="max-w-xl text-muted-foreground">
              This is the sample trip in the demo. Open it and every number below is there.
            </p>
          </div>
          <ol className="relative grid gap-6 border-l-2 border-dashed border-coral/40 pl-6">
            {STORY.map(({ day, place, text }) => (
              <li key={day} className="relative grid gap-1">
                <span aria-hidden className="absolute -left-[1.94rem] top-1.5 size-3 rounded-full border-2 border-coral bg-background" />
                <p className="text-sm font-semibold text-coral">
                  {day} · {place}
                </p>
                <p className="max-w-2xl leading-relaxed">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid items-center gap-8 lg:grid-cols-2">
          <div className="grid gap-2">
            <p className="eyebrow">Settling up</p>
            <h2 className="text-4xl text-primary">The trip ends. The maths is already done.</h2>
            <p className="max-w-md text-muted-foreground">
              Close the trip, pay each other, and mark every payment so nobody has to ask twice.
            </p>
          </div>
          <div className="grid gap-2">
            <p className="text-sm text-muted-foreground">The Rajasthan trip, settled:</p>
            <ul className="grid gap-3">
              <TransferRow from="Karan" to="Aman" amount="₹3,300.00" />
              <TransferRow from="Riya" to="Aman" amount="₹1,000.00" />
              <TransferRow from="Riya" to="Neha" amount="₹700.00" />
            </ul>
          </div>
        </section>

        <section className="grid justify-items-center gap-5 rounded-2xl border bg-card px-6 py-12 text-center shadow-soft">
          <Monkey className="h-16" />
          <h2 className="text-4xl text-primary">Where are you going next?</h2>
          <p className="max-w-md text-muted-foreground">
            Make a trip in a minute, or look around the Rajasthan trip first. No account needed for the demo.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/auth/sign-up">Start planning</Link>
            </Button>
            <DemoButton variant="outline" size="lg" />
          </div>
        </section>
      </PageContainer>
      <Horizon />
    </>
  );
}
