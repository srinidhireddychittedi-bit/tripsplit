"use server";

import { rememberPicked } from "@/features/map/picked";
import type { ActionState } from "@/components/action-form";
import { moveStop } from "@/domain/route";
import { getTrip } from "@/features/trips/queries";
import { runTripAction, type Client } from "@/server/trip-action";
import type { z } from "zod";
import {
  addStopSchema,
  moveStopSchema,
  segmentSchema,
  stopSchema,
  updateStopSchema,
} from "./schema";

const MESSAGES: Record<string, string> = {
  forbidden: "You are not allowed to change this route.",
  trip_closed: "This trip is closed.",
  version_conflict: "Someone else changed the route first. Check the latest and try again.",
  too_few_stops: "A route needs a starting place and a destination.",
  too_many_stops: "A route can have up to 50 stops.",
  invalid_times: "Departure cannot be before arrival.",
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
    errorMessage: (code) => MESSAGES[code] ?? "Could not save the route. Please retry.",
  });

export async function addStop(_: ActionState, form: FormData) {
  rememberPicked(form, "name", String(form.get("name") ?? ""));
  return run(
    addStopSchema,
    form,
    (db, i) =>
      db.rpc("add_stop", {
        p_trip_id: i.tripId,
        p_expected_route_version: i.routeVersion,
        p_position: i.position,
        p_name: i.name,
        p_arrival_local: i.arrival,
        p_departure_local: i.departure,
        p_stay_minutes: i.stayHours,
        p_notes: i.notes,
      }),
    "Stop added.",
  );
}

export async function updateStop(_: ActionState, form: FormData) {
  rememberPicked(form, "name", String(form.get("name") ?? ""));
  return run(
    updateStopSchema,
    form,
    (db, i) =>
      db.rpc("update_stop", {
        p_stop_id: i.stopId,
        p_expected_route_version: i.routeVersion,
        p_name: i.name,
        p_arrival_local: i.arrival,
        p_departure_local: i.departure,
        p_stay_minutes: i.stayHours,
        p_notes: i.notes,
      }),
    "Stop saved.",
  );
}

export async function removeStop(_: ActionState, form: FormData) {
  return run(
    stopSchema,
    form,
    (db, i) =>
      db.rpc("remove_stop", { p_stop_id: i.stopId, p_expected_route_version: i.routeVersion }),
    "Stop removed.",
  );
}

export async function reorderStop(_: ActionState, form: FormData) {
  return run(
    moveStopSchema,
    form,
    async (db, i) => {
      const trip = await getTrip(i.tripId);
      const order = [...(trip?.route_stops ?? [])]
        .sort((a, b) => a.position - b.position)
        .map((stop) => stop.id);
      if (!order.includes(i.stopId) || i.to >= order.length) {
        return { data: null, error: { message: "version_conflict" } };
      }
      return db.rpc("reorder_stops", {
        p_trip_id: i.tripId,
        p_expected_route_version: i.routeVersion,
        p_stop_ids: moveStop(order, i.stopId, i.to),
      });
    },
    "Moved.",
  );
}

export async function setLeg(_: ActionState, form: FormData) {
  return run(
    segmentSchema,
    form,
    (db, i) =>
      db.rpc("set_segment_mode", {
        p_segment_id: i.segmentId,
        p_expected_route_version: i.routeVersion,
        p_mode: i.mode,
        p_notes: i.notes,
      }),
    "Saved.",
  );
}
