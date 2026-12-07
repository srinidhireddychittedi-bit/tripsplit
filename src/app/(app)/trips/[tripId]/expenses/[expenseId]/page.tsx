import { ActionForm } from "@/components/action-form";
import { PageContainer } from "@/components/page-container";
import { formatMoney, toDecimalString } from "@/domain";
import { deleteExpense } from "@/features/expenses/actions";
import { ExpenseForm } from "@/features/expenses/expense-form";
import { listExpenses } from "@/features/expenses/queries";
import { categoryLabel } from "@/features/expenses/schema";
import { loadTrip } from "@/features/trips/context";
import { toLocalInput } from "@/lib/datetime";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Expense" };

export default async function ExpensePage({
  params,
}: {
  params: Promise<{ tripId: string; expenseId: string }>;
}) {
  const { tripId, expenseId } = await params;
  const [{ trip, me, canWrite, isAdmin, names }, expenses] = await Promise.all([
    loadTrip(tripId, `/expenses/${expenseId}`),
    listExpenses(tripId),
  ]);
  const expense = expenses.find((e) => e.id === expenseId);
  if (!expense) notFound();

  const currency = trip.currency_code;
  const canEdit = canWrite && (isAdmin || expense.created_by === me!.id);
  const local = toLocalInput(expense.incurred_at, trip.timezone);
  const overrides = expense.expense_participants.filter((p) => p.is_override);

  return (
    <PageContainer className="grid max-w-xl gap-4">
      <h1 className="text-primary">{expense.title}</h1>
      {overrides.length > 0 && (
        <ul className="rounded-md border border-coral p-3 text-sm">
          {overrides.map((p) => (
            <li key={p.member_id}>
              {names.get(p.member_id)} was included by an admin: {p.override_reason}
            </li>
          ))}
        </ul>
      )}
      {canEdit ? (
        <>
          <ExpenseForm
            tripId={trip.id}
            expenseId={expense.id}
            currency={currency}
            timeZone={trip.timezone}
            people={trip.trip_members}
            isAdmin={isAdmin}
            draft={{
              version: expense.version,
              title: expense.title,
              amount: toDecimalString(expense.amount_minor, currency),
              category: expense.category,
              date: expense.incurred_on ?? local.slice(0, 10),
              time: expense.incurred_on ? "" : local.slice(11),
              paidBy: expense.paid_by,
              splitType: expense.split_type as "equal" | "exact",
              isFixed: expense.is_fixed,
              notes: expense.notes ?? "",
              reason: overrides[0]?.override_reason ?? "",
              participants: expense.expense_shares.map((s) => s.member_id),
              exact: Object.fromEntries(
                expense.expense_shares.map((s) => [
                  s.member_id,
                  toDecimalString(s.share_minor, currency),
                ]),
              ),
            }}
          />
          <details className="text-sm">
            <summary className="cursor-pointer py-1 font-medium text-destructive">
              Delete this expense
            </summary>
            <div className="mt-2">
              <ActionForm
                action={deleteExpense}
                hidden={{ tripId: trip.id, expenseId: expense.id, version: expense.version }}
                submitLabel="Delete now"
                pendingLabel="Deleting…"
                variant="destructive"
              />
            </div>
          </details>
        </>
      ) : (
        <div className="grid gap-2 text-sm">
          <p>
            {formatMoney(expense.amount_minor, currency)} · {categoryLabel(expense.category)} · paid
            by {names.get(expense.paid_by)}
          </p>
          <ul className="grid gap-1">
            {expense.expense_shares.map((share) => (
              <li key={share.member_id} className="flex justify-between border-b py-1">
                <span>{names.get(share.member_id)}</span>
                <span className="tabular-nums">{formatMoney(share.share_minor, currency)}</span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground">
            {trip.status === "closed"
              ? "This trip is closed, so expenses cannot change."
              : "Only the person who added it or an admin can change it."}
          </p>
        </div>
      )}
    </PageContainer>
  );
}
