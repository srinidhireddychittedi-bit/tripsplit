import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { CalendarDays, MapPin, Users } from "lucide-react";
import Link from "next/link";
import type { TripSummary } from "./queries";

const day = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function TripCard({
  trip,
  userId,
}: {
  trip: TripSummary;
  userId: string;
}) {
  const stops = [...trip.route_stops].sort((a, b) => a.position - b.position);
  const me = trip.trip_members.find((member) => member.user_id === userId);

  return (
    <Card className="relative h-full transition-colors hover:border-primary">
      <CardHeader className="flex-row flex-wrap items-center gap-2 space-y-0">
        <h2 className="mr-auto text-lg font-semibold text-primary">
          {/* The pseudo-element makes the whole card clickable. */}
          <Link href={`/trips/${trip.id}`} className="after:absolute after:inset-0">
            {trip.name}
          </Link>
        </h2>
        {trip.is_demo && <Badge variant="secondary">Demo</Badge>}
        {me && <Badge variant="outline">{me.role === "admin" ? "Admin" : "Member"}</Badge>}
        {trip.status === "closed" && <Badge>Closed</Badge>}
      </CardHeader>
      <CardContent className="grid gap-2 text-sm text-muted-foreground">
        <p className="flex gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-coral" aria-hidden />
          {stops.map((stop) => stop.name).join(" → ")}
        </p>
        <p className="flex gap-2">
          <CalendarDays className="mt-0.5 size-4 shrink-0" aria-hidden />
          {day.format(new Date(trip.start_date))} –{" "}
          {day.format(new Date(trip.end_date))}
        </p>
        <p className="flex gap-2">
          <Users className="mt-0.5 size-4 shrink-0" aria-hidden />
          {trip.trip_members.map((member) => member.display_name).join(", ")}
        </p>
      </CardContent>
    </Card>
  );
}
