import { LiveRefresh } from "@/features/trips/live-refresh";
import { TripTabs } from "@/features/trips/trip-tabs";

export default async function TripLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;
  return (
    <>
      <TripTabs tripId={tripId} />
      <LiveRefresh tripId={tripId} />
      {children}
    </>
  );
}
