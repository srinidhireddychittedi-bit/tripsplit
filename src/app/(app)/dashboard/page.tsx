import { PageHeader } from "@/components/page-header";
import { PageContainer } from "@/components/page-container";
import { Horizon } from "@/components/travel/horizon";
import { PlaneArt } from "@/components/travel/art";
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
    <>
    <PageContainer className="grid gap-6">
      <PageHeader
        eyebrow="Your journal"
        title="Your trips"
        action={
          !user.isDemo && (
            <Button asChild>
              <Link href="/trips/new">New trip</Link>
            </Button>
          )
        }
      />
      {trips.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-2xl border border-dashed bg-card p-10 text-center">
          <div className="flex items-end">
            <PlaneArt className="h-24" />
            <Monkey hop className="-ml-6 h-24" />
          </div>
          <h2 className="text-primary">No trips yet</h2>
          <p className="max-w-xs text-sm text-muted-foreground">
            Create a trip and invite your friends, or join theirs with a code.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {!user.isDemo && (
              <Button asChild>
                <Link href="/trips/new">Create a trip</Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href="/join">Join with a code</Link>
            </Button>
          </div>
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
    <Horizon className="mt-auto" />
    </>
  );
}
