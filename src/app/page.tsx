import { Logo } from "@/components/logo";
import { PageContainer } from "@/components/page-container";
import { SetupNotice } from "@/components/setup-notice";
import { Button } from "@/components/ui/button";
import { DemoButton } from "@/features/auth/demo-button";
import { Route, ReceiptText, Scale, Users } from "lucide-react";
import Link from "next/link";

const FEATURES = [
  { icon: Route, title: "Plan", text: "Multi-stop routes with a travel mode for every leg." },
  { icon: Users, title: "Collaborate", text: "Invite friends, including late joiners and early leavers." },
  { icon: ReceiptText, title: "Track", text: "Split costs only among the people who shared them." },
  { icon: Scale, title: "Settle", text: "See who pays whom, with as few payments as possible." },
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
        <section className="grid justify-items-start gap-6">
          <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-primary sm:text-5xl">
            Plan the trip together. <span className="text-coral">Settle up</span> without the spreadsheet.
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
        </section>
        <section aria-label="What you can do" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="grid content-start gap-2 rounded-lg border bg-card p-5">
              <Icon className="size-6 text-coral" aria-hidden />
              <h2 className="font-semibold text-primary">{title}</h2>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </section>
        <p className="text-sm text-muted-foreground">
          Early preview: trip creation, expense entry and settlement are being built now.
        </p>
      </PageContainer>
    </>
  );
}
