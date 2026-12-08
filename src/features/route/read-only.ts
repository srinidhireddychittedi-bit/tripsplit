/**
 * Why the route editor is read-only for this viewer, or undefined when they
 * may edit it. The database enforces the same rules.
 */
export function routeReadOnlyReason(
  status: string,
  me: { role: string; left_at: string | null } | null | undefined,
): string | undefined {
  if (status === "closed") {
    const reopen = me?.role === "admin" ? " Reopen it from Balances to edit it again." : "";
    return `This trip is closed, so the route cannot change.${reopen}`;
  }
  if (me?.left_at) {
    return "A departure is recorded for you, so you can look but not change the route.";
  }
  return undefined;
}
