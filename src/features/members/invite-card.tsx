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
  invitation: { code: string; token: string } | null;
}) {
  const link = invitation && `${origin}/join/${invitation.token}`;

  return (
    <Card>
      <CardHeader>
        <h2 className="font-semibold text-primary">Invite people</h2>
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
          </>
        )}
        <div className="flex flex-wrap gap-2">
          <ActionForm
            action={createInvitation}
            hidden={{ tripId }}
            submitLabel={invitation ? "Replace link and code" : "Create invitation"}
            pendingLabel="Creating…"
            variant={invitation ? "outline" : "default"}
          />
          {invitation && (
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
