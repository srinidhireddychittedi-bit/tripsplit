export type Membership = {
  joinedAt: string | Date;
  leftAt: string | Date | null;
};

const time = (value: string | Date) => {
  const result = new Date(value).getTime();
  if (Number.isNaN(result)) throw new RangeError(`Invalid time: ${value}`);
  return result;
};

/**
 * Whether a member is charged by default for a cost at this instant: from the
 * moment they join, up to but not including the moment they leave.
 * `save_expense` in the database applies the same rule and is the authority.
 */
export function isEligible(member: Membership, incurredAt: string | Date) {
  const at = time(incurredAt);
  return (
    at >= time(member.joinedAt) &&
    (member.leftAt === null || at < time(member.leftAt))
  );
}

/** The members to preselect when adding an expense. */
export function eligibleMembers<T extends Membership>(
  members: readonly T[],
  incurredAt: string | Date,
): T[] {
  return members.filter((member) => isEligible(member, incurredAt));
}
