import { ActionForm } from "@/components/action-form";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { createInvitation, revokeInvitation } from "./actions";
import { CopyButton } from "./copy-button";

export function InviteCard({
  tripId,
  origin,
  invitation,
}: {
  tripId: string;
  origin: string;
  invitation: { code: string; token: string; expires_at: string | null } | null;
}) {
  const expired = Boolean(invitation?.expires_at && new Date(invitation.expires_at) <= new Date());
  const link = invitation && !expired && `${origin}/join/${invitation.token}`;

  return (
    <Card>
      <CardHeader>
        <h2 className="text-primary">Invite people</h2>
        <p className="text-sm text-muted-foreground">
          Anyone with the link or code can join. Their joining time is recorded.
        </p>
      </CardHeader>
      <CardContent className="grid gap-3">
        {invitation && link && (
          <>
            <p className="break-all rounded-md border bg-secondary/40 p-2 text-sm">{link}</p>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton text={link} label="Copy link" />
              <span className="font-mono text-lg tracking-widest">{invitation.code}</span>
              <CopyButton text={invitation.code} label="Copy code" />
            </div>
            <p className="text-xs text-muted-foreground">
              {invitation.expires_at
                ? `Works until ${new Date(invitation.expires_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })} (India time).`
                : "Works until you replace or turn it off."}
            </p>
          </>
        )}
        {expired && (
          <p role="note" className="rounded-lg bg-secondary px-3 py-2 text-sm">
            The last invitation has expired. Create a new one to invite more people.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <ActionForm
            action={createInvitation}
            hidden={{ tripId }}
            submitLabel={link ? "Replace link and code" : "Create invitation"}
            pendingLabel="Creating…"
            variant={link ? "outline" : "default"}
          >
            <label className="grid gap-1 text-sm">
              Link works for
              <select name="validDays" defaultValue="7" className="field-select">
                <option value="1">1 day</option>
                <option value="7">7 days</option>
                <option value="30">30 days</option>
                <option value="0">Until turned off</option>
              </select>
            </label>
          </ActionForm>
          {link && (
            <ActionForm
              action={revokeInvitation}
              hidden={{ tripId }}
              submitLabel="Turn off"
              pendingLabel="Turning off…"
              variant="ghost"
            />
          )}
        </div>
      </CardContent>
    </Card>
  );
}
