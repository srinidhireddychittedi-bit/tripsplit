"use server";

import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/server/auth";
import { z } from "zod";

/**
 * The trip's change counter: every route, member, expense or payment change
 * raises it. Row Level Security returns nothing for non-members.
 */
export async function tripRevision(tripId: string): Promise<number | null> {
  if (!z.uuid().safeParse(tripId).success || !(await getUser())) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("trips").select("revision").eq("id", tripId).maybeSingle();
  return data ? Number(data.revision) : null;
}
