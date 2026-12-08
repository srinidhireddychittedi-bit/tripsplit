import type { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;

/** Day offset from the trip start, local time HH:MM, notes. */
const STOPS: Record<string, { arrive?: [number, string]; depart?: [number, string]; notes: string }> = {
  Delhi: { depart: [0, "06:00"], notes: "Meet at New Delhi station, platform 1. Shatabdi to Jaipur." },
  Jaipur: { arrive: [0, "10:30"], depart: [2, "08:00"], notes: "Amber Fort early, Hawa Mahal after lunch. Hotel near MI Road." },
  Ajmer: { arrive: [2, "10:30"], depart: [2, "15:00"], notes: "Short stop for the Dargah. Carry a scarf." },
  Pushkar: { arrive: [2, "15:45"], depart: [4, "07:00"], notes: "Neha joins here on day 4. Scooters for the lake loop. Riya heads home after day 4." },
  Udaipur: { arrive: [4, "13:00"], notes: "City Palace, then sunset at Lake Pichola." },
};

function local(start: string, [days, time]: [number, string]) {
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return `${d.toISOString().slice(0, 10)}T${time}:00`;
}

function istMinute(iso: string) {
  const d = new Date(new Date(iso).getTime() + 330 * 60_000);
  return d.toISOString().slice(0, 16) + ":00";
}

/**
 * Adds times, notes, an early leaver and an exact split to the sample trip,
 * using only the same database functions a signed-in admin uses. Runs once:
 * a trip whose first stop already has notes is left alone.
 */
export async function enrichDemoTrip(db: Db, tripId: string) {
  const { data: trip } = await db.from("trips").select("start_date").eq("id", tripId).single();
  const { data: stops } = await db
    .from("route_stops")
    .select("id, name, notes, position")
    .eq("trip_id", tripId)
    .order("position");
  if (!trip || !stops?.length || stops[0].notes) return;

  for (const stop of stops) {
    const plan = STOPS[stop.name];
    if (!plan) continue;
    const { data: v } = await db.from("trips").select("route_version").eq("id", tripId).single();
    const { error } = await db.rpc("update_stop", {
      p_stop_id: stop.id,
      p_expected_route_version: v!.route_version,
      p_name: stop.name,
      p_arrival_local: plan.arrive ? local(trip.start_date, plan.arrive) : (null as unknown as string),
      p_departure_local: plan.depart ? local(trip.start_date, plan.depart) : (null as unknown as string),
      p_notes: plan.notes,
    });
    if (error) throw error;
  }

  const { data: members } = await db
    .from("trip_members")
    .select("id, display_name, version, joined_at")
    .eq("trip_id", tripId);
  const by = (name: string) => members!.find((m) => m.display_name.startsWith(name))!;

  // Riya leaves on the evening of day 4, after the scooter ride.
  const riya = by("Riya");
  const { error: leaveError } = await db.rpc("correct_membership_times", {
    p_member_id: riya.id,
    p_expected_version: riya.version,
    p_joined_local: istMinute(riya.joined_at),
    p_left_local: local(trip.start_date, [3, "18:00"]),
    p_reason: "Sample trip: Riya heads home from Pushkar.",
  });
  if (leaveError) throw leaveError;

  // After Riya left: a camel safari split exactly among the three still there.
  const [aman, karan, neha] = [by("Aman"), by("Karan"), by("Neha")];
  const at = new Date(`${local(trip.start_date, [3, "19:00"])}+05:30`).toISOString();
  const { error: expenseError } = await db.rpc("save_expense", {
    p_trip_id: tripId,
    p_expense_id: crypto.randomUUID(),
    p_expected_version: null as unknown as number,
    p_title: "Camel safari",
    p_amount_minor: 150000,
    p_category: "activities",
    p_incurred_at: at,
    p_paid_by: neha.id,
    p_split_type: "exact",
    p_is_fixed: false,
    p_notes: "Aman took the long ride.",
    p_shares: [
      { member_id: aman.id, share_minor: 60000 },
      { member_id: karan.id, share_minor: 40000 },
      { member_id: neha.id, share_minor: 50000 },
    ],
  });
  if (expenseError) throw expenseError;
}
