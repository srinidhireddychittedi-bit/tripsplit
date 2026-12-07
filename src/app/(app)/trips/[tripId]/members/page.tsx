import { ActionForm } from "@/components/action-form";
import { PageContainer } from "@/components/page-container";
import { leaveTrip } from "@/features/members/actions";
import { History } from "@/features/members/history";
import { InviteCard } from "@/features/members/invite-card";
import { MemberCard } from "@/features/members/member-card";
import { getInvitation, listMemberChanges } from "@/features/members/queries";
import { getTrip } from "@/features/trips/queries";
import { requireUser } from "@/server/auth";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Members" };

/** The address this page was reached on, used to build the invitation link. */
async function siteOrigin() {
  const list = await headers();
  return `${list.get("x-forwarded-proto") ?? "http"}://${list.get("host")}`;
}

export default async function MembersPage({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const user = await requireUser(`/trips/${tripId}/members`);
  const trip = await getTrip(tripId);
  if (!trip) notFound();

  const me = trip.trip_members.find((m) => m.user_id === user.id);
  const active = trip.status === "active";
  // Hides controls only; the database functions enforce the same rule.
  const isAdmin = active && me?.role === "admin" && me.left_at === null;
  const [invitation, changes] = await Promise.all([
    isAdmin && !user.isDemo ? getInvitation(trip.id) : null,
    listMemberChanges(trip.id),
  ]);
  const names = new Map(trip.trip_members.map((m) => [m.id, m.display_name]));
  const members = [...trip.trip_members].sort((a, b) => a.joined_at.localeCompare(b.joined_at));

  return (
    <PageContainer className="grid max-w-2xl gap-4">
      <div className="grid gap-1">
        <Link href={`/trips/${trip.id}`} className="text-sm text-primary underline">
          ← {trip.name}
        </Link>
        <h1 className="text-2xl font-bold text-primary">Members</h1>
      </div>

      {me?.left_at && (
        <p role="status" className="rounded-md border bg-secondary/40 p-3 text-sm">
          You left this trip, so it is read only. An admin can add you back.
        </p>
      )}

      {isAdmin &&
        (user.isDemo ? (
          <p className="text-sm text-muted-foreground">Invitations are off in the demo.</p>
        ) : (
          <InviteCard tripId={trip.id} origin={await siteOrigin()} invitation={invitation} />
        ))}

      <ul className="grid gap-3">
        {members.map((member) => (
          <li key={member.id}>
            <MemberCard
              tripId={trip.id}
              timeZone={trip.timezone}
              member={member}
              isMe={member.id === me?.id}
              canManage={isAdmin}
            />
          </li>
        ))}
      </ul>

      <History changes={changes} names={names} timeZone={trip.timezone} />

      {active && me && me.left_at === null && (
        <details className="text-sm">
          <summary className="cursor-pointer py-1 font-medium text-destructive">
            Leave this trip
          </summary>
          <div className="mt-2 grid gap-2">
            <p>Your past expenses stay. New ones will not include you.</p>
            <ActionForm
              action={leaveTrip}
              hidden={{ tripId: trip.id }}
              submitLabel="Leave now"
              pendingLabel="Leaving…"
              variant="destructive"
            />
          </div>
        </details>
      )}
    </PageContainer>
  );
}
