import { calculateBalances, settle, type LedgerExpense } from "@/domain";

export type SettlementRow = {
  from_member_id: string;
  to_member_id: string;
  amount_minor: number;
  status: string;
};

/**
 * Where everyone stands, counting payments already made, and the transfers that
 * would clear what is left. Null when the figures do not reconcile.
 */
export function settlementPosition(
  memberIds: readonly string[],
  expenses: readonly LedgerExpense[],
  settlements: readonly SettlementRow[],
) {
  const sheet = calculateBalances(
    memberIds,
    expenses,
    settlements
      .filter((s) => s.status === "paid")
      .map((s) => ({ from: s.from_member_id, to: s.to_member_id, amount: s.amount_minor })),
  );
  if (!sheet.ok) return null;
  const plan = settle(
    sheet.balances.map((b) => ({ memberId: b.memberId, amount: b.outstanding })),
  );
  return plan.ok ? { balances: sheet.balances, plan } : null;
}
