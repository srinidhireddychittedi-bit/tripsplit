import { Logo } from "@/components/logo";
import { PageContainer } from "@/components/page-container";
import { SetupNotice } from "@/components/setup-notice";
import { Monkey } from "@/components/travel/monkey";
import { Button } from "@/components/ui/button";
import { DemoButton } from "@/features/auth/demo-button";
import { Globe } from "@/features/map/globe";
import { MapCredit } from "@/features/map/map-credit";
import { Route, ReceiptText, Scale, Users } from "lucide-react";
import Link from "next/link";

// The demo trip's route, with coordinates from OpenStreetMap.
const SAMPLE_ROUTE = [
  { name: "Delhi", lat: 28.6328, lon: 77.2198, mode: "train" },
  { name: "Jaipur", lat: 26.9155, lon: 75.819, mode: "bus" },
  { name: "Ajmer", lat: 26.4691, lon: 74.639, mode: "car_cab" },
  { name: "Pushkar", lat: 26.4876, lon: 74.5578, mode: "bus" },
  { name: "Udaipur", lat: 24.5787, lon: 73.6863 },
];

const FEATURES = [
  { icon: Route, tint: "bg-sage/70", title: "Plan", text: "Multi-stop routes with a travel mode for every leg." },
  { icon: Users, tint: "bg-sky/70", title: "Collaborate", text: "Invite friends, including late joiners and early leavers." },
  { icon: ReceiptText, tint: "bg-peach/70", title: "Track", text: "Split costs only among the people who shared them." },
  { icon: Scale, tint: "bg-lavender/70", title: "Settle", text: "See who pays whom, with as few payments as possible." },
];

export default function Home() {
  return (
    <>
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <Button asChild variant="ghost" size="sm">
          <Link href="/auth/login">Sign in</Link>
        </Button>
      </header>
      <PageContainer className="grid gap-12 py-10 sm:py-16">
        <SetupNotice />
        <div className="grid items-center gap-8 lg:grid-cols-[3fr_2fr]">
        <section className="grid justify-items-start gap-6">
          <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-primary sm:text-5xl">
            Plan the trip together. <span className="italic text-coral">Settle up</span> without the spreadsheet.
          </h1>
          <p className="max-w-xl text-lg text-muted-foreground">
            One shared place for your group&apos;s route, expenses and who owes whom.
          </p>
          <div className="flex flex-wrap items-start gap-3">
            <Button asChild size="lg" className="bg-coral text-coral-foreground hover:bg-coral/90">
              <Link href="/auth/sign-up">Get started</Link>
            </Button>
            <DemoButton variant="outline" size="lg" />
          </div>
          <Monkey hop />
        </section>
        <figure className="grid gap-2">
          <Globe stops={SAMPLE_ROUTE} />
          <figcaption className="text-center text-sm italic text-muted-foreground">
            Delhi to Udaipur, one stop at a time.
          </figcaption>
          <MapCredit />
        </figure>
        </div>
        <section aria-label="What you can do" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, tint, title, text }) => (
            <div key={title} className="grid content-start gap-2 rounded-3xl border border-white/70 bg-card/85 p-5 shadow-soft">
              <span className={`grid size-10 place-items-center rounded-2xl ${tint}`}>
                <Icon className="size-5 text-primary" aria-hidden />
              </span>
              <h2 className="font-semibold text-primary">{title}</h2>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </section>
      </PageContainer>
    </>
  );
}
