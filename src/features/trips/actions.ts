"use server";

import type { ActionState } from "@/components/action-form";
import { rememberPicked } from "@/features/map/picked";
import { createClient } from "@/lib/supabase/server";
import { runTripAction } from "@/server/trip-action";
import { requireUser } from "@/server/auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { newTripSchema, tripSettingsSchema } from "./schema";

export async function createTrip(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser("/trips/new");
  const input = newTripSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: input.error.issues[0].message };

  const trip = input.data;
  rememberPicked(form, "origin", trip.origin);
  rememberPicked(form, "destination", trip.destination);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_trip", {
    p_name: trip.name,
    p_start_date: trip.startDate,
    p_end_date: trip.endDate,
    p_origin: trip.origin,
    p_destination: trip.destination,
    p_currency_code: trip.currency,
    p_timezone: trip.timeZone,
  });
  if (error) {
    return {
      error:
        error.message === "demo_not_allowed"
          ? "Demo accounts cannot create trips. Create an account first."
          : "Could not create the trip. Please retry.",
    };
  }
  revalidatePath("/dashboard");
  redirect(`/trips/${data}?welcome=1`);
}

const SETTINGS_ERRORS: Record<string, string> = {
  forbidden: "Only an admin can change these.",
  trip_closed: "This trip is closed.",
  version_conflict: "Someone else changed the trip first. Check the latest and try again.",
};

export async function updateTrip(_: ActionState, form: FormData) {
  return runTripAction({
    schema: tripSettingsSchema,
    form,
    call: (db, i) =>
      db.rpc("update_trip", {
        p_trip_id: i.tripId,
        p_expected_version: i.version,
        p_name: i.name,
        p_start_date: i.startDate,
        p_end_date: i.endDate,
      }),
    success: () => "Trip saved.",
    errorMessage: (code) => SETTINGS_ERRORS[code] ?? "Could not save the trip. Please retry.",
  });
}
