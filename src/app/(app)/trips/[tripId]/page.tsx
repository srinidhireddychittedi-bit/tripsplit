import { PageContainer } from "@/components/page-container";
import { Monkey } from "@/components/travel/monkey";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { RoutePreview } from "@/features/map/route-preview";
import { RouteCard } from "@/features/route/route-card";
import { loadTrip } from "@/features/trips/context";
import { formatDate } from "@/lib/datetime";
import { Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Trip" };

export default async function TripPage({
  params,
  searchParams,
}: {
  params: Promise<{ tripId: string }>;
  searchParams: Promise<{ welcome?: string }>;
}) {
  const { tripId } = await params;
  const { welcome } = await searchParams;
  const { trip, me, canWrite } = await loadTrip(tripId);

  const travelling = trip.trip_members.filter((m) => m.left_at === null);

  return (
    <PageContainer className="grid gap-4">
      <div className="grid gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-primary">{trip.name}</h1>
          {me && <Badge variant="outline">{me.role === "admin" ? "Admin" : "Member"}</Badge>}
          {trip.is_demo && <Badge variant="secondary">Demo</Badge>}
          {trip.status === "closed" && <Badge>Closed</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">
          {formatDate(trip.start_date)} – {formatDate(trip.end_date)} · {trip.currency_code} · times in{" "}
          {trip.timezone}
        </p>
      </div>

      {welcome && (
        <div role="status" className="flex items-center gap-4 rounded-3xl bg-peach/60 px-5 py-3">
          <Monkey hop className="h-20" />
          <p className="text-sm">
            <span className="block text-base font-semibold text-primary">Your trip is ready!</span>
            Invite your friends from Members, then add your stops below.
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[2fr_3fr] lg:items-start">
        <RoutePreview
          route={[...trip.route_stops]
            .sort((a, b) => a.position - b.position)
            .map((stop) => ({
              name: stop.name,
              mode: trip.route_segments.find((s) => s.from_stop_id === stop.id)?.mode ?? null,
            }))}
        />
        <RouteCard trip={trip} canEdit={canWrite} />
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-semibold text-primary">People</h2>
          <p className="text-sm text-muted-foreground">
            {travelling.map((m) => m.display_name).join(", ")}
          </p>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href={`/trips/${trip.id}/members`}>
              <Users aria-hidden /> Members and invitations
            </Link>
          </Button>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
