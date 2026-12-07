import { evaluateEligibility } from "./eligibility";
import { addMinor, assertMinor, MAX_AMOUNT_MINOR } from "./money";
import type {
  ExpenseParticipant,
  ExpenseShare,
  ExpenseWhen,
  Failure,
  Member,
  Minor,
  ParticipationOverride,
  Share,
  SplitMethod,
} from "./types";

export type { Share };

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
  for (const { amount } of shares) {
    assertMinor(amount);
    if (amount < 0) throw new RangeError("Amounts cannot be negative.");
  }
  const entered = addMinor(...shares.map((share) => share.amount));
  if (entered !== total) return { ok: false, difference: total - entered };
  return {
    ok: true,
    shares: [...shares].sort((a, b) => compareIds(a.memberId, b.memberId)),
  };
}

export type AllocationError =
  | "invalid_total"
  | "no_participants"
  | "duplicate_participant"
  | "unknown_member"
  | "ineligible_member"
  | "invalid_amount"
  | "total_mismatch";

export type Allocation =
  | { ok: true; shares: ExpenseShare[] }
  | Failure<AllocationError>;

const fail = (
  code: AllocationError,
  message: string,
  extra: { memberIds?: string[]; difference?: Minor } = {},
): Allocation => ({ ok: false, error: { code, message, ...extra } });

/**
 * The checked path for a new or edited expense: eligibility first, then the
 * split. Entered amounts are never altered.
 */
export function allocateExpense(input: {
  expenseId: string;
  total: Minor;
  method: SplitMethod;
  participants: readonly ExpenseParticipant[];
  members: readonly Member[];
  when: ExpenseWhen;
  timeZone: string;
  overrides?: readonly ParticipationOverride[];
}): Allocation {
  const { expenseId, total, method, participants, members, when, timeZone, overrides } = input;
  if (!Number.isSafeInteger(total) || total <= 0 || total > MAX_AMOUNT_MINOR) {
    return fail("invalid_total", "Enter a total more than zero.");
  }
  const ids = participants.map((p) => p.memberId);
  if (ids.length === 0) return fail("no_participants", "Pick at least one person.");
  if (new Set(ids).size !== ids.length) {
    return fail("duplicate_participant", "A person is listed twice.");
  }

  const byId = new Map(members.map((m) => [m.id, m]));
  const unknown = ids.filter((id) => !byId.has(id));
  if (unknown.length) return fail("unknown_member", "Not a trip member.", { memberIds: unknown });

  const eligibility = new Map(
    ids.map((id) => [
      id,
      evaluateEligibility({ member: byId.get(id)!, when, timeZone, expenseId, overrides }),
    ]),
  );
  const excluded = ids.filter((id) => !eligibility.get(id)!.included);
  if (excluded.length) {
    return fail("ineligible_member", "Someone picked was not on the trip then.", {
      memberIds: excluded,
    });
  }

  let shares: Share[];
  if (method === "equal") {
    if (participants.some((p) => p.amount !== undefined)) {
      return fail("invalid_amount", "An equal split takes no per-person amounts.");
    }
    shares = splitEqual(total, ids);
  } else {
    const bad = participants.filter(
      (p) => p.amount === undefined || !Number.isSafeInteger(p.amount) || p.amount < 0,
    );
    if (bad.length) {
      return fail("invalid_amount", "Enter an amount for everyone.", {
        memberIds: bad.map((p) => p.memberId),
      });
    }
    const result = splitExact(
      total,
      participants.map((p) => ({ memberId: p.memberId, amount: p.amount! })),
    );
    if (!result.ok) {
      return fail("total_mismatch", "The amounts do not add up to the total.", {
        difference: result.difference,
      });
    }
    shares = result.shares;
  }

  return {
    ok: true,
    shares: shares.map((share) => ({
      ...share,
      expenseId,
      splitMethod: method,
      overrideApplied: eligibility.get(share.memberId)!.status === "override",
    })),
  };
}
