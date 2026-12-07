import { PageContainer } from "@/components/page-container";
import { Monkey } from "@/components/travel/monkey";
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
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-primary">Your trips</h1>
        {!user.isDemo && (
          <Button asChild>
            <Link href="/trips/new">New trip</Link>
          </Button>
        )}
      </div>
      {trips.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-3xl border border-dashed bg-card/85 p-10 text-center">
          <Monkey hop />
          <p className="font-medium">No trips yet</p>
          <p className="text-sm text-muted-foreground">
            Create a trip and invite your friends, or join theirs with a code.
          </p>
          <Button asChild variant="outline">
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
