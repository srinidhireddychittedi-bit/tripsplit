import { PageContainer } from "@/components/page-container";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { signOut } from "@/features/auth/actions";
import { JoinButton } from "@/features/join/join-button";
import { inviteKeySchema } from "@/features/join/schema";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/server/auth";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Trip invitation",
  // Keep invitation tokens out of Referer headers.
  referrer: "no-referrer",
};

async function findInvitation(key: string) {
  if (!inviteKeySchema.safeParse(key).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_invitation_preview", {
    p_key: key,
  });
  if (error) throw new Error(`Could not load invitation: ${error.code}`);
  return data[0] ?? null;
}

export default async function InvitationPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  const user = await requireUser(`/join/${encodeURIComponent(key)}`);
  const invitation = await findInvitation(key);

  return (
    <PageContainer className="max-w-sm">
      <Card>
        <CardHeader>
          <h1 className="text-2xl font-bold text-primary">
            {invitation ? invitation.trip_name : "Invitation not found"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {invitation
              ? `${invitation.start_date} to ${invitation.end_date} · ${invitation.member_count} travelling`
              : "The link may have expired or been replaced. Ask for a new one."}
          </p>
        </CardHeader>
        <CardContent className="grid gap-3">
          {!invitation ? (
            <Button asChild variant="outline">
              <Link href="/join">Enter a code instead</Link>
            </Button>
          ) : invitation.already_member ? (
            <Button asChild>
              <Link href="/dashboard">You are already in. Open your trips</Link>
            </Button>
          ) : user.isDemo ? (
            <form action={signOut} className="grid gap-2">
              <input
                type="hidden"
                name="next"
                value={`/auth/sign-up?next=${encodeURIComponent(`/join/${key}`)}`}
              />
              <p className="text-sm">
                Demo accounts cannot join real trips.
              </p>
              <SubmitButton pendingLabel="Leaving demo…">
                Leave demo and create an account
              </SubmitButton>
            </form>
          ) : invitation.is_closed ? (
            <p className="text-sm">This trip is closed to new members.</p>
          ) : (
            <JoinButton inviteKey={key} />
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
