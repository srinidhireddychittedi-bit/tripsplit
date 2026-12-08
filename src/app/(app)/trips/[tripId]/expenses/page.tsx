import { PageHeader } from "@/components/page-header";
import { PageContainer } from "@/components/page-container";
import { LuggageArt } from "@/components/travel/art";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatMoney } from "@/domain";
import { expenseDate, listExpenses } from "@/features/expenses/queries";
import { CategoryIcon } from "@/features/expenses/category-icon";
import { categoryLabel } from "@/features/expenses/schema";
import { loadTrip } from "@/features/trips/context";
import { formatDate } from "@/lib/datetime";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Expenses" };

export default async function ExpensesPage({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const [{ trip, canWrite, names }, expenses] = await Promise.all([
    loadTrip(tripId, "/expenses"),
    listExpenses(tripId),
  ]);

  return (
    <PageContainer className="grid max-w-2xl gap-4">
      <PageHeader
        eyebrow={trip.name}
        title="Expenses"
        action={
          canWrite && (
            <Button asChild>
              <Link href={`/trips/${trip.id}/expenses/new`}>Add expense</Link>
            </Button>
          )
        }
      />
      {expenses.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-2xl border border-dashed bg-card p-10 text-center">
          <LuggageArt />
          <p className="text-sm text-muted-foreground">
            No expenses yet. Add the first one and everyone&apos;s share is worked out for you.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {expenses.map((expense) => (
            <li key={expense.id}>
              <Card className="relative transition-colors hover:border-primary">
                <CardContent className="flex gap-3 p-4">
                  <CategoryIcon category={expense.category} />
                  <div className="grid min-w-0 flex-1 gap-1">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/trips/${trip.id}/expenses/${expense.id}`}
                      className="font-medium after:absolute after:inset-0"
                    >
                      {expense.title}
                    </Link>
                    <span className="font-semibold tabular-nums">
                      {formatMoney(expense.amount_minor, trip.currency_code)}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(expenseDate(expense, trip.timezone))} ·{" "}
                    {categoryLabel(expense.category)} · paid by {names.get(expense.paid_by)} ·{" "}
                    {expense.split_type === "equal" ? "split equally" : "exact split"} between{" "}
                    {expense.expense_shares.length}
                  </p>
                  <div className="flex gap-2">
                    {expense.is_fixed && <Badge variant="secondary">Fixed</Badge>}
                    {expense.expense_participants.some((p) => p.is_override) && (
                      <Badge variant="outline">Admin override</Badge>
                    )}
                  </div>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
