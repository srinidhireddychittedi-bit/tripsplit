import { PageContainer } from "@/components/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { getTrip } from "@/features/trips/queries";
import { formatDate } from "@/lib/datetime";
import { requireUser } from "@/server/auth";
import { Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Trip" };

const MODES: Record<string, string> = {
  car_cab: "Car / cab",
  bus: "Bus",
  train: "Train",
  flight: "Flight",
  bike: "Bike",
  walk: "Walk",
};

export default async function TripPage({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  await requireUser(`/trips/${tripId}`);
  const trip = await getTrip(tripId);
  if (!trip) notFound();

  const stops = [...trip.route_stops].sort((a, b) => a.position - b.position);
  const modeFrom = new Map(trip.route_segments.map((s) => [s.from_stop_id, s.mode]));
  const travelling = trip.trip_members.filter((m) => m.left_at === null);

  return (
    <PageContainer className="grid gap-4">
      <div className="grid gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-primary">{trip.name}</h1>
          {trip.is_demo && <Badge variant="secondary">Demo</Badge>}
          {trip.status === "closed" && <Badge>Closed</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">
          {formatDate(trip.start_date)} – {formatDate(trip.end_date)} · {trip.currency_code}
        </p>
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-semibold text-primary">Route</h2>
        </CardHeader>
        <CardContent>
          <ol className="grid gap-1">
            {stops.map((stop, index) => (
              <li key={stop.id}>
                <p className="font-medium">{stop.name}</p>
                {index < stops.length - 1 && (
                  <p className="border-l-2 border-coral py-2 pl-3 text-sm text-muted-foreground">
                    {MODES[modeFrom.get(stop.id) ?? ""] ?? "Travel mode not chosen"}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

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
