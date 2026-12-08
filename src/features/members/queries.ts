import { createClient } from "@/lib/supabase/server";

/** The current link and code. RLS returns nothing to non-admins. */
export async function getInvitation(tripId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trip_invitations")
    .select("code, token, expires_at")
    .eq("trip_id", tripId)
    .is("revoked_at", null)
    .maybeSingle();
  if (error) throw new Error(`Could not load the invitation: ${error.code}`);
  return data;
}

export async function listMemberChanges(tripId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("activity_logs")
    .select("id, actor_member_id, entity_id, action, details, created_at")
    .eq("trip_id", tripId)
    .eq("entity_type", "trip_member")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(`Could not load the history: ${error.code}`);
  return data;
}
