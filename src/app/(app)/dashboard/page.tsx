import { PageContainer } from "@/components/page-container";
import { Button } from "@/components/ui/button";
import { listMyTrips } from "@/features/trips/queries";
import { TripCard } from "@/features/trips/trip-card";
import { requireUser } from "@/server/auth";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Your trips" };

export default async function DashboardPage() {
  const user = await requireUser();
  const trips = await listMyTrips();

  return (
    <PageContainer className="grid gap-6">
      <h1 className="text-2xl font-bold text-primary">Your trips</h1>
      {trips.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-lg border border-dashed bg-card p-10 text-center">
          <p className="font-medium">No trips yet</p>
          <p className="text-sm text-muted-foreground">
            Got an invite code from a friend? Join their trip. Creating your own
            trip is coming in the next update.
          </p>
          <Button asChild>
            <Link href="/join">Join with a code</Link>
          </Button>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {trips.map((trip) => (
            <li key={trip.id}>
              <TripCard trip={trip} userId={user.id} />
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
