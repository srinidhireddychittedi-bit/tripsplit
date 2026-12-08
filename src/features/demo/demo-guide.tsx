import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { restartDemo } from "@/features/auth/actions";

const STEPS = [
  { href: "members", label: "Members", text: "Neha joins on day 4. Riya heads home that evening." },
  { href: "expenses", label: "Expenses", text: "Equal splits, plus a camel safari split by exact amounts." },
  { href: "balances", label: "Balances", text: "Who owes whom, and the fewest payments to settle." },
  { href: "summary", label: "Summary", text: "Spending by category, by person and by day." },
];

/** Shown only on the sample trip: where to look, and a way to start over. */
export function DemoGuide({ tripId }: { tripId: string }) {
  return (
    <section aria-labelledby="demo-guide" className="rounded-xl border border-dashed bg-card p-4 sm:p-5">
      <h2 id="demo-guide" className="font-display text-lg">Take the tour</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        A sample trip for four friends. Neha joined on day 4, so the hotel and dinner from before
        she arrived are not split with her. The route below has times and notes for every stop. Change anything: it is your own copy.
      </p>
      <ol className="mt-3 grid gap-2 sm:grid-cols-2">
        {STEPS.map((s, i) => (
          <li key={s.href}>
            <Link
              href={`/trips/${tripId}/${s.href}`}
              className="block rounded-lg border p-3 transition-colors hover:bg-accent"
            >
              <span className="text-sm font-medium">
                {i + 1}. {s.label}
              </span>
              <span className="block text-sm text-muted-foreground">{s.text}</span>
            </Link>
          </li>
        ))}
      </ol>
      <form action={restartDemo} className="mt-3">
        <Button type="submit" variant="ghost" size="sm">
          <RotateCcw aria-hidden /> Start the demo again
        </Button>
      </form>
    </section>
  );
}
