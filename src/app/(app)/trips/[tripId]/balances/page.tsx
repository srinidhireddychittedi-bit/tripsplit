import { PageContainer } from "@/components/page-container";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { calculateBalances, formatMoney, settle } from "@/domain";
import { listExpenses, toLedger } from "@/features/expenses/queries";
import { loadTrip } from "@/features/trips/context";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Balances" };

export default async function BalancesPage({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const { trip, names } = await loadTrip(tripId, "/balances");
  const expenses = await listExpenses(trip.id);
  const sheet = calculateBalances(
    trip.trip_members.map((m) => m.id),
    expenses.map(toLedger),
  );
  const plan = sheet.ok
    ? settle(sheet.balances.map((b) => ({ memberId: b.memberId, amount: b.outstanding })))
    : null;
  const money = (minor: number) => formatMoney(minor, trip.currency_code);

  if (!sheet.ok || !plan?.ok) {
    return (
      <PageContainer>
        <p role="alert" className="text-destructive">
          These figures do not reconcile, so nothing is shown. Please report this.
        </p>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="grid max-w-2xl gap-4">
      <h1 className="text-2xl font-bold text-primary">Balances</h1>

      <Card>
        <CardHeader>
          <h2 className="font-semibold text-primary">Settle up</h2>
          <p className="text-sm text-muted-foreground">
            {plan.transactionCount === 0
              ? "Everyone is square."
              : `${plan.transactionCount} payment(s) clear every balance${
                  plan.isMinimal ? ", the fewest possible" : ""
                }. These are suggestions; nothing is marked as paid.`}
          </p>
        </CardHeader>
        {plan.transactionCount > 0 && (
          <CardContent>
            <ul className="grid gap-2">
              {plan.transfers.map((t) => (
                <li
                  key={`${t.from}-${t.to}`}
                  className="flex flex-wrap items-center gap-2 rounded-md border p-3"
                >
                  <span className="font-medium">{names.get(t.from)}</span>
                  <ArrowRight className="size-4 text-coral" aria-label="pays" />
                  <span className="mr-auto font-medium">{names.get(t.to)}</span>
                  <span className="font-semibold tabular-nums">{money(t.amount)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-semibold text-primary">Everyone</h2>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-3">
            {sheet.balances.map((b) => (
              <li key={b.memberId} className="grid gap-1 border-b pb-3 last:border-0">
                <div className="flex justify-between gap-3">
                  <span className="font-medium">{names.get(b.memberId)}</span>
                  <span className="font-semibold tabular-nums">
                    {b.net > 0
                      ? `gets back ${money(b.net)}`
                      : b.net < 0
                        ? `owes ${money(-b.net)}`
                        : "square"}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Paid {money(b.paid)} · share of costs {money(b.consumed)}
                </p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
