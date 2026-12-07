import type {
  ExpenseWhen,
  Member,
  MembershipPeriod,
  ParticipationOverride,
} from "./types";

export type Membership = MembershipPeriod;

export type EligibilityStatus = "eligible" | "joined_later" | "left_earlier" | "override";

export type EligibilityResult = {
  memberId: string;
  /** Whether the person may be charged. */
  included: boolean;
  status: EligibilityStatus;
  explanation: string;
  override?: ParticipationOverride;
};

const EXPLANATIONS: Record<EligibilityStatus, string> = {
  eligible: "On the trip at the time.",
  joined_later: "Joined the trip after this.",
  left_earlier: "Left the trip before this.",
  override: "Added by an admin.",
};

const time = (value: string | Date) => {
  const result = new Date(value).getTime();
  if (Number.isNaN(result)) throw new RangeError(`Invalid time: ${value}`);
  return result;
};

/** The calendar date (YYYY-MM-DD) of an instant in a time zone. */
export function dateInTimeZone(instant: string | Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(time(instant)));
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function assertDate(date: string) {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new RangeError(`Invalid date: ${date}`);
  }
}

function assertPeriods(periods: readonly MembershipPeriod[]) {
  if (periods.length === 0) throw new RangeError("A member needs a membership period.");
  const sorted = [...periods].sort((a, b) => time(a.joinedAt) - time(b.joinedAt));
  sorted.forEach((period, i) => {
    if (period.leftAt !== null && time(period.leftAt) <= time(period.joinedAt)) {
      throw new RangeError("A member cannot leave before joining.");
    }
    const previous = sorted[i - 1];
    if (previous && (previous.leftAt === null || time(previous.leftAt) > time(period.joinedAt))) {
      throw new RangeError("Membership periods overlap.");
    }
  });
  return sorted;
}

/**
 * Where the cost falls relative to one period: -1 before it, 0 inside, 1 after.
 *
 * Timestamps use the half-open interval [joined, left). A date-only cost counts
 * on both the joining and the departure day, as dates in the trip's time zone.
 */
function position(period: MembershipPeriod, when: ExpenseWhen, timeZone: string) {
  if (when.precision === "timestamp") {
    const at = time(when.at);
    if (at < time(period.joinedAt)) return -1;
    return period.leftAt !== null && at >= time(period.leftAt) ? 1 : 0;
  }
  assertDate(when.date);
  if (when.date < dateInTimeZone(period.joinedAt, timeZone)) return -1;
  return period.leftAt !== null && when.date > dateInTimeZone(period.leftAt, timeZone) ? 1 : 0;
}

/**
 * Whether a member may be charged for a cost, and why. Someone outside their
 * membership is included only through an override naming them and the expense.
 * `save_expense` in the database applies the same rules and is the authority.
 */
export function evaluateEligibility(input: {
  member: Member;
  when: ExpenseWhen;
  timeZone: string;
  expenseId?: string;
  overrides?: readonly ParticipationOverride[];
}): EligibilityResult {
  const { member, when, timeZone, expenseId, overrides = [] } = input;
  const places = assertPeriods(member.periods).map((p) => position(p, when, timeZone));
  const result = (status: EligibilityStatus, override?: ParticipationOverride) => ({
    memberId: member.id,
    included: status === "eligible" || status === "override",
    status,
    explanation: EXPLANATIONS[status],
    ...(override && { override }),
  });

  if (places.includes(0)) return result("eligible");

  const override = overrides.find(
    (o) => o.memberId === member.id && o.expenseId === expenseId,
  );
  if (override) {
    if (!override.reason.trim() || !override.authorizedBy) {
      throw new RangeError("An override needs a reason and an authorising admin.");
    }
    time(override.authorizedAt);
    return result("override", override);
  }
  return result(places[0] === -1 ? "joined_later" : "left_earlier");
}

/** Default eligibility for an exact instant, without overrides. */
export function isEligible(member: MembershipPeriod, incurredAt: string | Date) {
  assertPeriods([member]);
  return position(member, { precision: "timestamp", at: incurredAt }, "UTC") === 0;
}

/** The members to preselect when adding an expense at an exact instant. */
export function eligibleMembers<T extends MembershipPeriod>(
  members: readonly T[],
  incurredAt: string | Date,
): T[] {
  return members.filter((member) => isEligible(member, incurredAt));
}
