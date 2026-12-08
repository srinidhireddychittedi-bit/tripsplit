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
  const now = new Date();
  const joinsLater = new Date(member.joined_at) > now;
  const leavesLater = member.left_at !== null && new Date(member.left_at) > now;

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
          {!active && <Badge variant="secondary">{leavesLater ? "Leaving" : "Left"}</Badge>}
          {joinsLater && <Badge variant="secondary">Joining</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">
          {joinsLater ? "Joins" : "Joined"} {formatDateTime(member.joined_at, timeZone)}
          {member.left_at && (
            <>
              {" "}
              · {leavesLater ? "Leaves" : "Left"} {formatDateTime(member.left_at, timeZone)}
            </>
          )}
        </p>
        {canManage && (
          <details className="reveal text-sm">
            <summary>Manage</summary>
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
              {active && !joinsLater && (
                <ActionForm
                  action={markLeft}
                  hidden={hidden}
                  submitLabel="Mark as left now"
                  pendingLabel="Saving…"
                  variant="outline"
                />
              )}
              {/* Only the fields are keyed: keying the form would drop its message. */}
              <ActionForm
                action={correctTimes}
                hidden={hidden}
                submitLabel="Save corrected times"
                pendingLabel="Saving…"
              >
                {/* Remounted when the member changes, so the form never pairs old
                    values with the new version and undoes someone's correction. */}
                <div key={member.version} className="grid gap-3">
                <p className="text-muted-foreground">
                  Correct the times ({timeZone}). Every change is recorded. Leave “Left” empty if
                  they are still on the trip. Future times up to the end of the trip are allowed; once
                  a departure is entered, that person can view the trip but not change it.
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
                </div>
              </ActionForm>
            </div>
          </details>
        )}
      </CardContent>
    </Card>
  );
}
