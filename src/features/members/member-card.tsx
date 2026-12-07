import { ActionForm } from "@/components/action-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateTime, toLocalInput } from "@/lib/datetime";
import { correctTimes, markLeft, setRole } from "./actions";

type Member = {
  id: string;
  user_id: string | null;
  display_name: string;
  role: string;
  joined_at: string;
  left_at: string | null;
  version: number;
};

export function MemberCard({
  tripId,
  timeZone,
  member,
  isMe,
  canManage,
}: {
  tripId: string;
  timeZone: string;
  member: Member;
  isMe: boolean;
  canManage: boolean;
}) {
  const hidden = { tripId, memberId: member.id, version: member.version };
  const active = member.left_at === null;
  const isAdmin = member.role === "admin";

  return (
    <Card>
      <CardContent className="grid gap-2 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto font-medium">
            {member.display_name}
            {/* The demo's sample name already says "(you)". */}
            {isMe && !member.display_name.endsWith("(you)") && (
              <span className="text-muted-foreground"> (you)</span>
            )}
          </p>
          <Badge variant={isAdmin ? "default" : "outline"}>{isAdmin ? "Admin" : "Member"}</Badge>
          {!active && <Badge variant="secondary">Left</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">
          Joined {formatDateTime(member.joined_at, timeZone)}
          {member.left_at && <> · Left {formatDateTime(member.left_at, timeZone)}</>}
        </p>
        {canManage && (
          <details className="text-sm">
            <summary className="cursor-pointer py-1 font-medium text-primary">Manage</summary>
            <div className="mt-3 grid gap-5">
              {active && member.user_id && (
                <ActionForm
                  action={setRole}
                  hidden={{ ...hidden, role: isAdmin ? "member" : "admin" }}
                  submitLabel={isAdmin ? "Make a member" : "Make an admin"}
                  pendingLabel="Saving…"
                  variant="outline"
                />
              )}
              {active && (
                <ActionForm
                  action={markLeft}
                  hidden={hidden}
                  submitLabel="Mark as left now"
                  pendingLabel="Saving…"
                  variant="outline"
                />
              )}
              <ActionForm
                // Remount with fresh defaults after a successful change.
                key={member.version}
                action={correctTimes}
                hidden={hidden}
                submitLabel="Save corrected times"
                pendingLabel="Saving…"
              >
                <p className="text-muted-foreground">
                  Correct the times ({timeZone}). Every change is recorded. Leave “Left” empty if
                  they are still on the trip.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1">
                    <Label htmlFor={`joined-${member.id}`}>Joined</Label>
                    <Input
                      id={`joined-${member.id}`}
                      name="joined"
                      type="datetime-local"
                      defaultValue={toLocalInput(member.joined_at, timeZone)}
                      required
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`left-${member.id}`}>Left</Label>
                    <Input
                      id={`left-${member.id}`}
                      name="left"
                      type="datetime-local"
                      defaultValue={
                        member.left_at ? toLocalInput(member.left_at, timeZone) : ""
                      }
                    />
                  </div>
                </div>
                <div className="grid gap-1">
                  <Label htmlFor={`reason-${member.id}`}>Reason</Label>
                  <Input id={`reason-${member.id}`} name="reason" maxLength={500} required />
                </div>
              </ActionForm>
            </div>
          </details>
        )}
      </CardContent>
    </Card>
  );
}
