import { PageHeader } from "@/components/page-header";
import { PageContainer } from "@/components/page-container";
import { Card, CardContent } from "@/components/ui/card";
import { summarizeSpending } from "@/domain/analytics";
import { calculateBalances, formatMoney } from "@/domain";
import { expenseDate, listExpenses, toLedger } from "@/features/expenses/queries";
import { categoryLabel } from "@/features/expenses/schema";
import { BarList } from "@/features/summary/bar-list";
import { loadTrip } from "@/features/trips/context";
import { formatDate } from "@/lib/datetime";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Summary" };

// Ink and gold by day, warm white and gold by night (see globals.css).
// Each pair was checked for colour-vision separation on its own surface.
const INK = "var(--chart-1)";
const GOLD = "var(--chart-2)";

export default async function SummaryPage({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const [{ trip, names }, expenses] = await Promise.all([
    loadTrip(tripId, "/summary"),
    listExpenses(tripId),
  ]);
  const spending = summarizeSpending(
    expenses.map((e) => ({
      amount: e.amount_minor,
      category: e.category,
      date: expenseDate(e, trip.timezone),
    })),
  );
  const sheet = calculateBalances(
    trip.trip_members.map((m) => m.id),
    expenses.map(toLedger),
  );
  const money = (minor: number) => formatMoney(minor, trip.currency_code);
  const spent = [{ name: "Spent", color: INK }];

  return (
    <PageContainer className="grid max-w-2xl gap-4">
      <PageHeader eyebrow={trip.name} title="Trip summary" />
      <Card>
        <CardContent className="p-6">
          <p className="text-sm text-muted-foreground">Total spent</p>
          <p className="text-4xl font-bold tabular-nums text-primary">{money(spending.total)}</p>
          <p className="text-sm text-muted-foreground">{expenses.length} expense(s)</p>
        </CardContent>
      </Card>
      {expenses.length === 0 ? (
        <p className="text-sm text-muted-foreground">Add expenses to see the breakdown.</p>
      ) : (
        <>
          {sheet.ok && (
            <BarList
              title="Paid and consumed, per person"
              series={[
                { name: "Paid", color: INK },
                { name: "Share of costs", color: GOLD },
              ]}
              rows={sheet.balances.map((b) => ({
                label: names.get(b.memberId) ?? "Someone",
                values: [b.paid, b.consumed],
              }))}
              format={money}
            />
          )}
          <BarList
            title="By category"
            series={spent}
            rows={spending.byCategory.map((c) => ({
              label: categoryLabel(c.category),
              values: [c.amount],
            }))}
            format={money}
          />
          <BarList
            title="Day by day"
            series={spent}
            rows={spending.byDay.map((d) => ({ label: formatDate(d.date), values: [d.amount] }))}
            format={money}
          />
        </>
      )}
    </PageContainer>
  );
}
