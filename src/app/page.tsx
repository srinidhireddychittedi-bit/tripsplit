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
import Link from "next/link";

// The demo trip's route, with coordinates from OpenStreetMap.
const SAMPLE_ROUTE = [
  { name: "Delhi", lat: 28.6328, lon: 77.2198, mode: "train" },
  { name: "Jaipur", lat: 26.9155, lon: 75.819, mode: "bus" },
  { name: "Ajmer", lat: 26.4691, lon: 74.639, mode: "car_cab" },
  { name: "Pushkar", lat: 26.4876, lon: 74.5578, mode: "bus" },
  { name: "Udaipur", lat: 24.5787, lon: 73.6863 },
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
                <Link href="/auth/sign-up">Get started</Link>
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

        <section className="grid items-center gap-8 lg:grid-cols-2">
          <div className="grid gap-2">
            <p className="eyebrow">Settling up</p>
            <h2 className="text-4xl text-primary">The trip ends. The maths is already done.</h2>
            <p className="max-w-md text-muted-foreground">
              Close the trip, pay each other, and mark every payment so nobody has to ask twice.
            </p>
          </div>
          <div className="grid gap-2">
            <p className="text-sm text-muted-foreground">For example:</p>
            <ul className="grid gap-3">
              <TransferRow from="Riya" to="Aman" amount="₹1,700.00" />
              <TransferRow from="Neha" to="Aman" amount="₹300.00" />
            </ul>
          </div>
        </section>
      </PageContainer>
      <Horizon />
    </>
  );
}
