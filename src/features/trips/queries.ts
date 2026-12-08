import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

/** Trips the signed-in user belongs to; RLS does the filtering. */
export async function listMyTrips() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trips")
    .select(
      "id, name, start_date, end_date, status, is_demo, trip_members(id, user_id, display_name, role, left_at), route_stops(name, position)",
    )
    .order("start_date", { ascending: false });
  if (error) throw new Error(`Could not load trips: ${error.code}`);
  return data;
}

export type TripSummary = Awaited<ReturnType<typeof listMyTrips>>[number];

/** One trip with its route and people, or null if it is not the caller's. */
export async function getTrip(tripId: string) {
  if (!z.uuid().safeParse(tripId).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trips")
    .select(
      "id, name, start_date, end_date, status, is_demo, currency_code, timezone, version, route_version, ledger_version, trip_members(id, user_id, display_name, role, joined_at, left_at, version), route_stops(id, name, position, arrival_at, departure_at, stay_minutes, notes), route_segments(id, from_stop_id, mode, notes)",
    )
    .eq("id", tripId)
    .maybeSingle();
  if (error) throw new Error(`Could not load the trip: ${error.code}`);
  return data;
}
