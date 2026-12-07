import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { formatDateTime } from "@/lib/datetime";
import type { listMemberChanges } from "./queries";

type Change = Awaited<ReturnType<typeof listMemberChanges>>[number];
type Times = { joined_at: string; left_at: string | null };

function describe(change: Change, name: string, timeZone: string) {
  const details = change.details as Record<string, unknown>;
  const window = (times: Times) =>
    `${formatDateTime(times.joined_at, timeZone)} → ${
      times.left_at ? formatDateTime(times.left_at, timeZone) : "still on"
    }`;

  switch (change.action) {
    case "member.joined":
      return `${name} joined`;
    case "member.left":
      return `${name} left`;
    case "member.marked_left":
      return `${name} was marked as left`;
    case "member.role_changed":
      return `${name} is now ${details.after === "admin" ? "an admin" : "a member"}`;
    case "member.times_corrected":
      return `${name}’s times corrected from ${window(details.before as Times)} to ${window(
        details.after as Times,
      )}. Reason: ${details.reason}`;
    default:
      return `${name}: ${change.action}`;
  }
}

export function History({
  changes,
  names,
  timeZone,
}: {
  changes: Change[];
  names: Map<string, string>;
  timeZone: string;
}) {
  return (
    <Card>
      <CardHeader>
        <h2 className="font-semibold text-primary">Membership history</h2>
      </CardHeader>
      <CardContent>
        {changes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No changes yet.</p>
        ) : (
          <ul className="grid gap-3 text-sm">
            {changes.map((change) => (
              <li key={change.id}>
                <p>{describe(change, names.get(change.entity_id ?? "") ?? "Someone", timeZone)}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(change.created_at, timeZone)} · by{" "}
                  {names.get(change.actor_member_id) ?? "someone"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
