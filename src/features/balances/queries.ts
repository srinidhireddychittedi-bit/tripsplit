import { isUuid } from "@/lib/ids";
import { createClient } from "@/lib/supabase/server";

export async function listSettlements(tripId: string) {
  if (!isUuid(tripId)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settlements")
    .select("id, from_member_id, to_member_id, amount_minor, status, paid_at, marked_by, version")
    .eq("trip_id", tripId)
    .order("created_at")
    .order("id");
  if (error) throw new Error(`Could not load settlements: ${error.code}`);
  return data;
}

export type Settlement = Awaited<ReturnType<typeof listSettlements>>[number];
