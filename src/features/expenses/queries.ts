import { dateInTimeZone, type LedgerExpense } from "@/domain";
import { isUuid } from "@/lib/ids";
import { createClient } from "@/lib/supabase/server";

/** The trip's expenses that are not deleted, newest first. */
export async function listExpenses(tripId: string) {
  if (!isUuid(tripId)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .select(
      "id, title, amount_minor, category, incurred_at, incurred_on, paid_by, split_type, is_fixed, notes, created_by, version, expense_shares(member_id, share_minor), expense_participants(member_id, is_override, override_reason)",
    )
    .eq("trip_id", tripId)
    .is("deleted_at", null)
    .order("incurred_at", { ascending: false });
  if (error) throw new Error(`Could not load expenses: ${error.code}`);
  return data;
}

export type ExpenseRow = Awaited<ReturnType<typeof listExpenses>>[number];

export const toLedger = (expense: ExpenseRow): LedgerExpense => ({
  id: expense.id,
  paidBy: expense.paid_by,
  amount: expense.amount_minor,
  shares: expense.expense_shares.map((s) => ({ memberId: s.member_id, amount: s.share_minor })),
});

export const expenseDate = (expense: ExpenseRow, timeZone: string) =>
  expense.incurred_on ?? dateInTimeZone(expense.incurred_at, timeZone);
