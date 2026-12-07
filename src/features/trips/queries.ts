import { createClient } from "@/lib/supabase/server";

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
