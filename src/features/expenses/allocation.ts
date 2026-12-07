import { allocateExpense, parseAmount, type Member } from "@/domain";
import { fromLocalInput } from "@/lib/datetime";

export type TripPerson = {
  id: string;
  display_name: string;
  joined_at: string;
  left_at: string | null;
};

export const toMember = (person: TripPerson): Member => ({
  id: person.id,
  periods: [{ joinedAt: person.joined_at, leftAt: person.left_at }],
});

type Input = {
  expenseId: string;
  amount: string;
  currency: string;
  date: string;
  time: string;
  timeZone: string;
  splitType: "equal" | "exact";
  participants: string[];
  /** What was typed for each person in an exact split. */
  exact: Record<string, string>;
  people: TripPerson[];
  /** The admin adding people from outside their membership, if any. */
  adminId: string | null;
  reason: string;
};

/**
 * Turns the form into the shares to store, using the financial engine for every
 * rule. Runs on the server; whatever the browser calculated is ignored.
 */
export function buildAllocation(input: Input) {
  const fail = (error: string) => ({ ok: false as const, error });
  const total = parseAmount(input.amount, input.currency);
  if (!total.ok) return fail(total.error);

  const participants: { memberId: string; amount?: number }[] = [];
  for (const memberId of input.participants) {
    if (input.splitType === "equal") {
      participants.push({ memberId });
      continue;
    }
    const share = parseAmount(input.exact[memberId] ?? "", input.currency, { allowZero: true });
    if (!share.ok) return fail("Enter an amount for everyone included (0 is allowed).");
    participants.push({ memberId, amount: share.minor });
  }

  const at = fromLocalInput(`${input.date}T${input.time || "12:00"}`, input.timeZone);
  const result = allocateExpense({
    expenseId: input.expenseId,
    total: total.minor,
    method: input.splitType,
    participants,
    members: input.people.map(toMember),
    when: input.time
      ? { precision: "timestamp", at }
      : { precision: "date", date: input.date },
    timeZone: input.timeZone,
    overrides: input.adminId
      ? input.participants.map((memberId) => ({
          memberId,
          expenseId: input.expenseId,
          reason: input.reason || "Included by a trip admin",
          authorizedBy: input.adminId!,
          authorizedAt: new Date(),
        }))
      : [],
  });

  if (!result.ok) {
    const names = result.error.memberIds
      ?.map((id) => input.people.find((p) => p.id === id)?.display_name ?? "someone")
      .join(", ");
    return fail(names ? `${result.error.message} (${names})` : result.error.message);
  }
  return { ok: true as const, total: total.minor, at, shares: result.shares };
}
