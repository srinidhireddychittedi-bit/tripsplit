"use server";

import { logEvent } from "@/server/log";
import type { ActionState } from "@/components/action-form";
import { getTrip } from "@/features/trips/queries";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/server/auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { buildAllocation } from "./allocation";
import { deleteExpenseSchema, expenseSchema } from "./schema";

const MESSAGES: Record<string, string> = {
  forbidden: "You are not allowed to do that.",
  trip_closed: "This trip is closed.",
  version_conflict:
    "Someone else changed this expense. Reload to see the latest, then try again.",
  ineligible_member:
    "Only an admin can include someone who was not on the trip then.",
  not_found: "This expense no longer exists.",
};
const message = (code: string) =>
  MESSAGES[code] ?? "Could not save. Please retry.";

export async function saveExpense(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = expenseSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const input = parsed.data;

  const trip = await getTrip(input.tripId);
  const me = trip?.trip_members.find((m) => m.user_id === user.id);
  if (!trip || !me || me.left_at) return { error: MESSAGES.forbidden };

  const participants = form.getAll("participant").map(String);
  const allocation = buildAllocation({
    ...input,
    currency: trip.currency_code,
    timeZone: trip.timezone,
    participants,
    exact: Object.fromEntries(
      participants.map((id) => [id, String(form.get(`amount:${id}`) ?? "")]),
    ),
    people: trip.trip_members,
    adminId: me.role === "admin" ? me.id : null,
  });
  if (!allocation.ok) return { error: allocation.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_expense", {
    p_trip_id: trip.id,
    p_expense_id: input.expenseId,
    // Null creates; the generated type cannot express that.
    p_expected_version: input.version as number,
    p_title: input.title,
    p_amount_minor: allocation.total,
    p_category: input.category,
    p_incurred_at: allocation.at,
    p_incurred_on: input.time ? undefined : input.date,
    p_paid_by: input.paidBy,
    p_split_type: input.splitType,
    p_is_fixed: input.isFixed === "on",
    p_notes: input.notes || undefined,
    p_shares: allocation.shares.map((share) => ({
      member_id: share.memberId,
      share_minor: share.amount,
      ...(share.overrideApplied && {
        override_reason: input.reason || undefined,
      }),
    })),
  });
  if (error) {
    logEvent("expense_action_failed", { code: error.message.slice(0, 60) });
    return { error: message(error.message) };
  }

  revalidatePath(`/trips/${trip.id}`, "layout");
  redirect(`/trips/${trip.id}/expenses`);
}

export async function deleteExpense(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireUser();
  const input = deleteExpenseSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: input.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_expense", {
    p_expense_id: input.data.expenseId,
    p_expected_version: input.data.version,
  });
  if (error) {
    logEvent("expense_action_failed", { code: error.message.slice(0, 60) });
    return { error: message(error.message) };
  }

  revalidatePath(`/trips/${input.data.tripId}`, "layout");
  redirect(`/trips/${input.data.tripId}/expenses`);
}
