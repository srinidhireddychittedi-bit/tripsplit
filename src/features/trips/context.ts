import { requireUser } from "@/server/auth";
import { notFound } from "next/navigation";
import { getTrip } from "./queries";

/** The trip for a page, plus what the signed-in person may do on it. */
export async function loadTrip(tripId: string, path = "") {
  const user = await requireUser(`/trips/${tripId}${path}`);
  const trip = await getTrip(tripId);
  if (!trip) notFound();
  const me = trip.trip_members.find((m) => m.user_id === user.id);
  // Hides controls only; the database functions enforce the same rules.
  const canWrite = trip.status === "active" && !!me && me.left_at === null;
  return {
    trip,
    me,
    canWrite,
    isAdmin: canWrite && me?.role === "admin",
    names: new Map(trip.trip_members.map((m) => [m.id, m.display_name])),
  };
}
