"use server";

import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/server/auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { inviteKeySchema } from "./schema";

export type JoinState = { error?: string };

const MESSAGES: Record<string, string> = {
  invalid_invitation: "This invitation is no longer valid.",
  trip_closed: "This trip is closed to new members.",
  demo_not_allowed: "Demo accounts cannot join real trips.",
};

export async function openInvitation(
  _: JoinState,
  form: FormData,
): Promise<JoinState> {
  const key = inviteKeySchema.safeParse(String(form.get("key") ?? ""));
  if (!key.success) return { error: key.error.issues[0].message };
  redirect(`/join/${key.data}`);
}

export async function joinTrip(
  _: JoinState,
  form: FormData,
): Promise<JoinState> {
  const key = inviteKeySchema.safeParse(String(form.get("key") ?? ""));
  if (!key.success) return { error: key.error.issues[0].message };
  await requireUser(`/join/${key.data}`);

  const supabase = await createClient();
  // Returns the trip id, also for someone who is already a member.
  const { data, error } = await supabase.rpc("join_trip", { p_key: key.data });
  if (error) {
    return { error: MESSAGES[error.message] ?? "Could not join. Please retry." };
  }
  revalidatePath("/dashboard");
  redirect(`/trips/${data}`);
}
