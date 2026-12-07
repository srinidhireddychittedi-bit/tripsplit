import { assertMinor, type Minor } from "./money";
import type { Share } from "./split";

export type LedgerExpense = {
  paidBy: string;
  amount: Minor;
  shares: readonly Share[];
};

/** A settlement payment that has actually been made. */
export type Payment = { from: string; to: string; amount: Minor };

export type Balance = {
  memberId: string;
  paid: Minor;
  consumed: Minor;
  /** paid - consumed: positive is owed money, negative owes money. */
  net: Minor;
  /** What is still open after settlement payments. */
  outstanding: Minor;
};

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
