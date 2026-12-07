"use server";

import type { ActionState } from "@/components/action-form";
import { listExpenses, toLedger } from "@/features/expenses/queries";
import { getTrip } from "@/features/trips/queries";
import { runTripAction, type Client } from "@/server/trip-action";
import type { z } from "zod";
import { settlementPosition } from "./position";
import { listSettlements } from "./queries";
import { closeTripSchema, reopenTripSchema, setPaidSchema } from "./schema";

const MESSAGES: Record<string, string> = {
  forbidden: "You are not allowed to do that.",
  trip_closed: "This trip is already closed.",
  trip_not_closed: "This trip is open, so payments cannot be changed.",
  version_conflict: "Something changed first. Check the latest figures and try again.",
  transfers_do_not_settle: "The figures changed. Check them and try again.",
};

const run = <T extends { tripId: string }>(
  schema: z.ZodType<T>,
  form: FormData,
  call: (supabase: Client, input: T) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
  done: string,
) =>
  runTripAction({
    schema,
    form,
    call,
    success: () => done,
    errorMessage: (code) => MESSAGES[code] ?? "Could not save that. Please retry.",
  });

export async function closeTrip(_: ActionState, form: FormData) {
  return run(
    closeTripSchema,
    form,
    async (db, i) => {
      // The transfers are worked out here, never taken from the browser. The
      // database refuses them if the ledger moved or they do not clear it.
      const [trip, expenses, settlements] = await Promise.all([
        getTrip(i.tripId),
        listExpenses(i.tripId),
        listSettlements(i.tripId),
      ]);
      const position =
        trip &&
        settlementPosition(
          trip.trip_members.map((m) => m.id),
          expenses.map(toLedger),
          settlements,
        );
      if (!position) return { data: null, error: { message: "unreconciled" } };
      return db.rpc("close_trip", {
        p_trip_id: i.tripId,
        p_expected_ledger_version: i.ledgerVersion,
        p_transfers: position.plan.transfers.map((t) => ({
          from_member_id: t.from,
          to_member_id: t.to,
          amount_minor: t.amount,
        })),
      });
    },
    "Trip closed.",
  );
}

export async function reopenTrip(_: ActionState, form: FormData) {
  return run(
    reopenTripSchema,
    form,
    (db, i) => db.rpc("reopen_trip", { p_trip_id: i.tripId }),
    "Trip reopened.",
  );
}

export async function setPaid(_: ActionState, form: FormData) {
  return run(
    setPaidSchema,
    form,
    (db, i) =>
      db.rpc("set_settlement_paid", {
        p_settlement_id: i.settlementId,
        p_expected_version: i.version,
        p_paid: i.paid,
      }),
    "Saved.",
  );
}
