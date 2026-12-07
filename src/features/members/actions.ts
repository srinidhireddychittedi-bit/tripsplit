"use server";

import type { ActionState } from "@/components/action-form";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/server/auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { memberErrorMessage } from "./errors";
import { correctionSchema, memberSchema, roleSchema, tripSchema } from "./schema";

type Client = Awaited<ReturnType<typeof createClient>>;
type Result = { data: unknown; error: { message: string } | null };

/**
 * Validates the form, calls one database function and refreshes the trip. The
 * database decides who is allowed; this only reports its answer.
 */
async function run<T extends { tripId: string }>(
  schema: z.ZodType<T>,
  form: FormData,
  call: (supabase: Client, input: T) => PromiseLike<Result>,
  success: (data: unknown) => string,
): Promise<ActionState> {
  await requireUser();
  const input = schema.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: input.error.issues[0].message };

  const { data, error } = await call(await createClient(), input.data);
  // Refresh even after a failure, so a conflict shows the latest data.
  revalidatePath(`/trips/${input.data.tripId}`, "layout");
  revalidatePath("/dashboard");
  return error ? { error: memberErrorMessage(error.message) } : { message: success(data) };
}

export async function setRole(_: ActionState, form: FormData) {
  return run(
    roleSchema,
    form,
    (db, i) =>
      db.rpc("set_member_role", {
        p_member_id: i.memberId,
        p_expected_version: i.version,
        p_role: i.role,
      }),
    () => "Role updated.",
  );
}

export async function markLeft(_: ActionState, form: FormData) {
  return run(
    memberSchema,
    form,
    (db, i) =>
      db.rpc("mark_member_left", { p_member_id: i.memberId, p_expected_version: i.version }),
    () => "Marked as left.",
  );
}

export async function correctTimes(_: ActionState, form: FormData) {
  return run(
    correctionSchema,
    form,
    (db, i) =>
      db.rpc("correct_membership_times", {
        p_member_id: i.memberId,
        p_expected_version: i.version,
        p_joined_local: i.joined,
        p_left_local: i.left,
        p_reason: i.reason,
      }),
    (outside) =>
      Number(outside) > 0
        ? `Saved. ${outside} existing expense share(s) now fall outside this window. They were not changed.`
        : "Saved.",
  );
}

export async function leaveTrip(_: ActionState, form: FormData) {
  return run(
    tripSchema,
    form,
    (db, i) => db.rpc("leave_trip", { p_trip_id: i.tripId }),
    () => "You have left the trip.",
  );
}

export async function createInvitation(_: ActionState, form: FormData) {
  return run(
    tripSchema,
    form,
    (db, i) => db.rpc("create_invitation", { p_trip_id: i.tripId }),
    () => "New invitation ready. Older links no longer work.",
  );
}

export async function revokeInvitation(_: ActionState, form: FormData) {
  return run(
    tripSchema,
    form,
    (db, i) => db.rpc("revoke_invitation", { p_trip_id: i.tripId }),
    () => "Invitation turned off.",
  );
}
