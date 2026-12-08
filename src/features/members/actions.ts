"use server";

import type { ActionState } from "@/components/action-form";
import { runTripAction, type Client } from "@/server/trip-action";
import type { z } from "zod";
import { memberErrorMessage } from "./errors";
import { correctionSchema, memberSchema, roleSchema, tripSchema, invitationSchema } from "./schema";

const run = <T extends { tripId: string }>(
  schema: z.ZodType<T>,
  form: FormData,
  call: (supabase: Client, input: T) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
  success: (data: unknown) => string,
) => runTripAction({ schema, form, call, success, errorMessage: memberErrorMessage });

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
    invitationSchema,
    form,
    (db, i) =>
      db.rpc("create_invitation", {
        p_trip_id: i.tripId,
        // The database refuses to join through a link past this time.
        ...(i.validDays !== "0" && {
          p_expires_at: new Date(Date.now() + Number(i.validDays) * 864e5).toISOString(),
        }),
      }),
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
