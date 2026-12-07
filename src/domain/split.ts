import { assertMinor, MAX_AMOUNT_MINOR, type Minor } from "./money";

export type Share = { memberId: string; amount: Minor };

/** Plain code-unit order, identical on every machine and locale. */
export const compareIds = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function assertTotal(total: Minor) {
  assertMinor(total);
  if (total <= 0 || total > MAX_AMOUNT_MINOR) {
    throw new RangeError(`Invalid expense total: ${total}`);
  }
}

function assertDistinct(memberIds: readonly string[]) {
  if (memberIds.length === 0) throw new RangeError("Pick at least one person.");
  if (new Set(memberIds).size !== memberIds.length) {
    throw new RangeError("A person is listed twice.");
  }
}

/**
 * Splits a total so the shares add up exactly and differ by at most one minor
 * unit. The leftover units go to the first members in id order.
 */
export function splitEqual(total: Minor, memberIds: readonly string[]): Share[] {
  assertTotal(total);
  assertDistinct(memberIds);
  const remainder = total % memberIds.length;
  const base = (total - remainder) / memberIds.length;
  return [...memberIds].sort(compareIds).map((memberId, index) => ({
    memberId,
    amount: base + (index < remainder ? 1 : 0),
  }));
}

export type ExactSplit =
  | { ok: true; shares: Share[] }
  /** `difference` is the total minus what was entered: positive means short. */
  | { ok: false; difference: Minor };

/** Checks hand-entered amounts. Never adjusts them to make them fit. */
export function splitExact(total: Minor, shares: readonly Share[]): ExactSplit {
  assertTotal(total);
  assertDistinct(shares.map((share) => share.memberId));
  let entered = 0;
  for (const { amount } of shares) {
    assertMinor(amount);
    if (amount <= 0) throw new RangeError("Each amount must be more than zero.");
    entered += amount;
  }
  if (entered !== total) return { ok: false, difference: total - entered };
  return {
    ok: true,
    shares: [...shares].sort((a, b) => compareIds(a.memberId, b.memberId)),
  };
}
