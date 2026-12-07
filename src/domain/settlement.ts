import { compareIds } from "./splitting";
import type { Failure, Position, SettlementResult, SettlementTransfer } from "./types";
import { verifySettlement } from "./verification";

export type { Position };
export type Transfer = SettlementTransfer;

export type SettlementPlan = {
  transfers: Transfer[];
  /** False only for very large groups, where the count may not be the lowest. */
  isMinimal: boolean;
};

/** Largest group solved exactly by default. */
export const EXACT_LIMIT = 20;
/** Beyond this the tables would need hundreds of megabytes, whatever the budget. */
const HARD_LIMIT = 24;

/**
 * Work for the exact method is about n * 2^n steps, known before starting. A
 * step budget (not a clock) keeps results identical on every machine.
 */
export const DEFAULT_MAX_OPERATIONS = EXACT_LIMIT * 2 ** EXACT_LIMIT;

export type SettlementOptions = { maxOperations?: number };

/** Largest debtor pays largest creditor until everyone is square. */
function settleGreedily(positions: readonly Position[]): Transfer[] {
  const open = positions.map((position) => ({ ...position }));
  const transfers: Transfer[] = [];
  const largest = (sign: 1 | -1) =>
    open
      .filter((p) => Math.sign(p.amount) === sign)
      .sort((a, b) => sign * (b.amount - a.amount) || compareIds(a.memberId, b.memberId))[0];

  for (;;) {
    const debtor = largest(-1);
    const creditor = largest(1);
    if (!debtor || !creditor) return transfers;
    const amount = Math.min(-debtor.amount, creditor.amount);
    transfers.push({ from: debtor.memberId, to: creditor.memberId, amount });
    debtor.amount += amount;
    creditor.amount -= amount;
  }
}

/**
 * Splits the positions into as many groups summing to zero as possible. A group
 * of size k needs k - 1 transfers, so more groups means fewer transfers.
 * Dynamic programming over subsets: O(n * 2^n).
 */
function zeroSumGroups(positions: readonly Position[]): Position[][] {
  const n = positions.length;
  const size = 1 << n;
  // Whole numbers far below 2^53, so Float64 addition is exact.
  const sum = new Float64Array(size);
  const groups = new Uint8Array(size);

  for (let mask = 1; mask < size; mask++) {
    const lowest = mask & -mask;
    sum[mask] = sum[mask ^ lowest] + positions[31 - Math.clz32(lowest)].amount;
    let best = 0;
    for (let rest = mask; rest; rest &= rest - 1) {
      best = Math.max(best, groups[mask ^ (rest & -rest)]);
    }
    groups[mask] = best + (sum[mask] === 0 ? 1 : 0);
  }

  // Walk back along an optimal path; each zero-sum subset ends a group.
  const result: Position[][] = [];
  let group: Position[] = [];
  let mask = size - 1;
  while (mask) {
    const wanted = groups[mask] - (sum[mask] === 0 ? 1 : 0);
    let i = 0;
    while (!(mask & (1 << i)) || groups[mask ^ (1 << i)] !== wanted) i++;
    group.push(positions[i]);
    mask ^= 1 << i;
    if (sum[mask] === 0) {
      result.push(group);
      group = [];
    }
  }
  return result;
}

/** For large groups: clear exact opposite pairs first, then settle greedily. */
function settleLarge(positions: readonly Position[]): Transfer[] {
  const transfers: Transfer[] = [];
  const used = new Set<string>();
  for (const debtor of positions) {
    if (debtor.amount >= 0) continue;
    const match = positions.find(
      (p) => p.amount === -debtor.amount && !used.has(p.memberId),
    );
    if (!match) continue;
    used.add(debtor.memberId).add(match.memberId);
    transfers.push({ from: debtor.memberId, to: match.memberId, amount: match.amount });
  }
  return transfers.concat(
    settleGreedily(positions.filter((p) => !used.has(p.memberId))),
  );
}

export type SettlementError = "duplicate_member" | "unsafe_amount" | "unbalanced" | "unverified";

const fail = (code: SettlementError, message: string): Failure<SettlementError> => ({
  ok: false,
  error: { code, message },
});

/**
 * Who should pay whom. Works on net positions only, so circular debts cancel.
 * Deterministic: the order of the input does not affect the result. Every
 * result is checked by the independent verifier before it is returned.
 */
export function settle(
  positions: readonly Position[],
  { maxOperations = DEFAULT_MAX_OPERATIONS }: SettlementOptions = {},
): ({ ok: true } & SettlementResult) | Failure<SettlementError> {
  if (new Set(positions.map((p) => p.memberId)).size !== positions.length) {
    return fail("duplicate_member", "A member is listed twice.");
  }
  let total = 0;
  for (const { amount } of positions) {
    total += amount;
    if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(total)) {
      return fail("unsafe_amount", "Balances must be whole, safe minor units.");
    }
  }
  if (total !== 0) return fail("unbalanced", "Balances must add up to zero.");

  const originalBalances = [...positions].sort((a, b) => compareIds(a.memberId, b.memberId));
  const open = originalBalances.filter((p) => p.amount !== 0);
  const exact = open.length <= HARD_LIMIT && open.length * 2 ** open.length <= maxOperations;
  const transfers = exact ? zeroSumGroups(open).flatMap(settleGreedily) : settleLarge(open);
  transfers.sort((a, b) => compareIds(a.from, b.from) || compareIds(a.to, b.to));

  const check = verifySettlement(originalBalances, transfers);
  if (!check.ok) return fail("unverified", check.errors.join(" "));

  return {
    ok: true,
    transfers,
    transactionCount: transfers.length,
    algorithm: exact ? "exact" : "greedy",
    isMinimal: exact,
    originalBalances,
    finalBalances: check.finalBalances,
    verified: true,
  };
}

/** `settle` for callers that treat bad input as a programming error. */
export function planSettlement(
  positions: readonly Position[],
  options?: SettlementOptions,
): SettlementPlan {
  const result = settle(positions, options);
  if (!result.ok) throw new RangeError(result.error.message);
  return { transfers: result.transfers, isMinimal: result.isMinimal };
}
