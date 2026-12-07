/** Shared types of the financial engine. No React, Next.js or Supabase here. */

/** A whole number of minor units: paise for INR. */
export type Minor = number;

export type CurrencyConfig = { code: string; exponent: number };

export type MembershipPeriod = {
  joinedAt: string | Date;
  /** Null while the person is still on the trip. */
  leftAt: string | Date | null;
};

export type Member = { id: string; periods: readonly MembershipPeriod[] };

/** An exact instant, or only a calendar date in the trip's time zone. */
export type ExpenseWhen =
  | { precision: "timestamp"; at: string | Date }
  | { precision: "date"; date: string };

/** An admin's explicit decision to include someone outside their membership. */
export type ParticipationOverride = {
  memberId: string;
  expenseId: string;
  reason: string;
  authorizedBy: string;
  authorizedAt: string | Date;
};

export type SplitMethod = "equal" | "exact";

/** Who takes part. `amount` is given for exact splits only. */
export type ExpenseParticipant = { memberId: string; amount?: Minor };

export type Share = { memberId: string; amount: Minor };

export type ExpenseShare = Share & {
  expenseId: string;
  splitMethod: SplitMethod;
  overrideApplied: boolean;
};

export type LedgerExpense = {
  id?: string;
  paidBy: string;
  amount: Minor;
  shares: readonly Share[];
  /** "planned" costs are not yet spent and are left out of balances. */
  status?: "incurred" | "planned";
};

export type Expense = LedgerExpense & {
  id: string;
  splitMethod: SplitMethod;
  when: ExpenseWhen;
};

/** A settlement payment that has actually been made. */
export type Payment = { from: string; to: string; amount: Minor };

export type MemberBalance = {
  memberId: string;
  paid: Minor;
  consumed: Minor;
  /** paid - consumed: positive is owed money, negative owes money. */
  net: Minor;
  /** What is still open after settlement payments. */
  outstanding: Minor;
};

/** Positive amount: this member is owed. Negative: this member owes. */
export type Position = { memberId: string; amount: Minor };

/** A recommended payment. It is not a record that money has moved. */
export type SettlementTransfer = { from: string; to: string; amount: Minor };

export type Verification = {
  ok: boolean;
  errors: string[];
  finalBalances: Position[];
};

export type SettlementResult = {
  transfers: SettlementTransfer[];
  transactionCount: number;
  algorithm: "exact" | "greedy";
  /** True only when the transfer count is proven to be the lowest possible. */
  isMinimal: boolean;
  originalBalances: Position[];
  finalBalances: Position[];
  verified: boolean;
};

/** Expected failures are returned, not thrown. */
export type Failure<Code extends string> = {
  ok: false;
  error: { code: Code; message: string; memberIds?: string[]; difference?: Minor };
};
