import { Postmark } from "@/components/travel/postmark";
import { Vignette } from "@/components/travel/vignette";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/datetime";
import Link from "next/link";
import type { TripSummary } from "./queries";

export function TripCard({ trip, userId }: { trip: TripSummary; userId: string }) {
  const stops = [...trip.route_stops].sort((a, b) => a.position - b.position);
  const me = trip.trip_members.find((member) => member.user_id === userId);

  return (
    <Card className="relative h-full overflow-hidden transition-transform focus-within:border-primary hover:border-primary motion-safe:hover:-translate-y-0.5">
      <Vignette seed={trip.id} />
      <CardContent className="grid gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="grid gap-1">
            <h2 className="text-3xl text-primary">
              {/* The pseudo-element makes the whole card clickable. */}
              <Link href={`/trips/${trip.id}`} className="after:absolute after:inset-0">
                {trip.name}
              </Link>
            </h2>
            <p className="text-sm text-muted-foreground">
              {formatDate(trip.start_date)} – {formatDate(trip.end_date)}
            </p>
          </div>
          <Postmark date={trip.start_date} className="h-12 shrink-0" />
        </div>
        <p className="text-sm font-medium">{stops.map((stop) => stop.name).join(" → ")}</p>
        <div className="flex flex-wrap items-center gap-2 border-t border-dashed pt-3">
          <p className="mr-auto text-sm text-muted-foreground">
            {trip.trip_members.map((member) => member.display_name).join(", ")}
          </p>
          {trip.is_demo && <Badge variant="secondary">Demo</Badge>}
          {me && <Badge variant="outline">{me.role === "admin" ? "Admin" : "Member"}</Badge>}
          {trip.status === "closed" && <Badge>Closed</Badge>}
        </div>
      </CardContent>
    </Card>
  );
}
