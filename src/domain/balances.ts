import { addMinor, assertMinor } from "./money";
import type { Failure, LedgerExpense, MemberBalance, Minor, Payment } from "./types";

export type { LedgerExpense, Payment };
export type Balance = MemberBalance;

/**
 * Derives every member's balance from the ledger. Pass all members, including
 * those who left, and only expenses that are not deleted.
 */
export function computeBalances(
  memberIds: readonly string[],
  expenses: readonly LedgerExpense[],
  payments: readonly Payment[] = [],
): Balance[] {
  const balances = new Map<string, Balance>(
    memberIds.map((memberId) => [
      memberId,
      { memberId, paid: 0, consumed: 0, net: 0, outstanding: 0 },
    ]),
  );
  const of = (memberId: string) => {
    const balance = balances.get(memberId);
    if (!balance) throw new RangeError(`Unknown member: ${memberId}`);
    return balance;
  };

  for (const expense of expenses) {
    if (expense.status === "planned") continue;
    assertMinor(expense.amount);
    let shared = 0;
    for (const share of expense.shares) {
      assertMinor(share.amount);
      of(share.memberId).consumed += share.amount;
      shared += share.amount;
    }
    if (shared !== expense.amount) {
      throw new RangeError("Shares do not add up to the expense total.");
    }
    of(expense.paidBy).paid += expense.amount;
  }

  for (const balance of balances.values()) {
    balance.net = balance.paid - balance.consumed;
    balance.outstanding = balance.net;
    assertMinor(balance.net);
  }

  for (const { from, to, amount } of payments) {
    assertMinor(amount);
    of(from).outstanding += amount;
    of(to).outstanding -= amount;
  }

  return [...balances.values()];
}

export type BalanceSheet = {
  ok: true;
  balances: MemberBalance[];
  /** Everything actually spent. */
  totalCost: Minor;
  /** Still owed by debtors, and still owed to creditors. These are equal. */
  totalPayable: Minor;
  totalReceivable: Minor;
};

/**
 * Balances plus trip totals, with the invariants checked. Bad data produces an
 * error instead of figures that do not add up.
 */
export function calculateBalances(
  memberIds: readonly string[],
  expenses: readonly LedgerExpense[],
  payments: readonly Payment[] = [],
): BalanceSheet | Failure<"invalid_ledger" | "invariant_violation"> {
  let balances: MemberBalance[];
  let totalCost: Minor;
  try {
    balances = computeBalances(memberIds, expenses, payments);
    totalCost = addMinor(
      ...expenses.filter((e) => e.status !== "planned").map((e) => e.amount),
    );
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { ok: false, error: { code: "invalid_ledger", message: error.message } };
  }

  const sum = (pick: (b: MemberBalance) => Minor) => addMinor(...balances.map(pick));
  const totalPayable = sum((b) => Math.max(0, -b.outstanding));
  const totalReceivable = sum((b) => Math.max(0, b.outstanding));
  if (
    sum((b) => b.paid) !== totalCost ||
    sum((b) => b.consumed) !== totalCost ||
    sum((b) => b.net) !== 0 ||
    totalPayable !== totalReceivable
  ) {
    return {
      ok: false,
      error: { code: "invariant_violation", message: "Balances do not reconcile." },
    };
  }
  return { ok: true, balances, totalCost, totalPayable, totalReceivable };
}
