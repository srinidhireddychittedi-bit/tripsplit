import { DemoGuide } from "@/features/demo/demo-guide";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PlacesProvider } from "@/features/map/places-provider";
import { RoutePreview } from "@/features/map/route-preview";
import { AddStopLink } from "@/features/route/add-stop-link";
import { routeReadOnlyReason } from "@/features/route/read-only";
import { RouteCard } from "@/features/route/route-card";
import { loadTrip } from "@/features/trips/context";
import { TripSettings } from "@/features/trips/settings-form";
import { WelcomeBanner } from "@/features/trips/welcome-banner";
import { formatDate } from "@/lib/datetime";
import { Plus, Scale, UserPlus, Users } from "lucide-react";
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
  const { trip, me, canWrite, isAdmin } = await loadTrip(tripId);

  const travelling = trip.trip_members.filter((m) => m.left_at === null);
  const route = [...trip.route_stops]
    .sort((a, b) => a.position - b.position)
    .map((stop) => ({
      name: stop.name,
      mode: trip.route_segments.find((s) => s.from_stop_id === stop.id)?.mode ?? null,
    }));
  const readOnlyReason = routeReadOnlyReason(trip.status, me);

  return (
    <PageContainer className="grid gap-4">
      <PageHeader eyebrow="The journey" title={trip.name}>
        <p className="text-sm text-muted-foreground">
          {formatDate(trip.start_date)} – {formatDate(trip.end_date)} · {trip.currency_code} · times in{" "}
          {trip.timezone}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          {me && <Badge variant="outline">{me.role === "admin" ? "Admin" : "Member"}</Badge>}
          {trip.is_demo && <Badge variant="secondary">Demo</Badge>}
          {trip.status === "closed" && <Badge>Closed</Badge>}
        </div>
      </PageHeader>

      <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
        {canWrite && (
          <Button asChild>
            <Link href={`/trips/${trip.id}/expenses/new`}>
              <Plus aria-hidden /> Add expense
            </Link>
          </Button>
        )}
        {canWrite && <AddStopLink />}
        {isAdmin && !trip.is_demo && (
          <Button asChild variant="outline">
            <Link href={`/trips/${trip.id}/members`}>
              <UserPlus aria-hidden /> Invite friends
            </Link>
          </Button>
        )}
        <Button asChild variant="outline">
          <Link href={`/trips/${trip.id}/balances`}>
            <Scale aria-hidden /> {trip.status === "closed" ? "Confirm payments" : "See balances"}
          </Link>
        </Button>
      </nav>

      {isAdmin && <TripSettings trip={trip} />}

      {trip.is_demo && <DemoGuide tripId={trip.id} />}

      {welcome && <WelcomeBanner />}

      {/* The editor comes first on a phone; on a wide screen the map sits beside it. */}
      <PlacesProvider names={route.map((stop) => stop.name)}>
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr] lg:items-start">
          <RouteCard trip={trip} canEdit={canWrite} readOnlyReason={readOnlyReason} />
          <div className="lg:order-first">
            <RoutePreview route={route} />
          </div>
        </div>
      </PlacesProvider>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-5">
          <div className="mr-auto">
            <h2 className="text-primary">Travelling together</h2>
            <p className="text-sm text-muted-foreground">
              {travelling.map((m) => m.display_name).join(", ")}
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href={`/trips/${trip.id}/members`}>
              <Users aria-hidden /> Members
            </Link>
          </Button>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
