// Wording and visibility rules for the Balances page, kept out of the JSX so
// they can be tested on their own. The database enforces the same permissions;
// these only decide which controls to show.

type Viewer = { id: string; role: string; left_at: string | null } | null | undefined;

/** An admin who has not left the trip. */
export const isActiveAdmin = (me: Viewer): boolean =>
  me?.role === "admin" && me.left_at === null;

/**
 * Whether the viewer may mark a saved settlement paid or unpaid: only once the
 * trip is closed; the receiver and admins always may, the payer only to mark
 * it paid.
 */
export function canChangeSettlement(
  me: Viewer,
  settlement: { from_member_id: string; to_member_id: string; status: string },
  closed: boolean,
): boolean {
  if (!closed || !me) return false;
  if (isActiveAdmin(me) || me.id === settlement.to_member_id) return true;
  return settlement.status !== "paid" && me.id === settlement.from_member_id;
}

/** "gets back ₹50.00", "owes ₹20.00" or "square". */
export function balanceLabel(outstanding: number, money: (minor: number) => string): string {
  if (outstanding > 0) return `gets back ${money(outstanding)}`;
  if (outstanding < 0) return `owes ${money(-outstanding)}`;
  return "square";
}

/** The line under "Final settlement" on a closed trip. */
export function closedSummary(total: number, unpaid: number): string {
  if (total === 0) return "The trip is closed and nobody owes anything.";
  if (unpaid === 0) return "The trip is closed and every payment is marked as paid.";
  return `The trip is closed. ${unpaid} payment(s) still to be made.`;
}

/** The line under "Settle up" on an open trip. */
export function planSummary(transactionCount: number, isMinimal: boolean): string {
  if (transactionCount === 0) return "Everyone is square.";
  const fewest = isMinimal ? ", the fewest possible" : "";
  return `${transactionCount} payment(s) clear every balance${fewest}. These are suggestions until the trip is closed.`;
}

/** Which of the three settlement steps the trip is on. */
export function settlementStep(closed: boolean, expenseCount: number): 0 | 1 | 2 {
  if (closed) return 2;
  return expenseCount > 0 ? 1 : 0;
}
