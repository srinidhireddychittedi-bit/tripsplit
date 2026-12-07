import { z } from "zod";

export const closeTripSchema = z.object({
  tripId: z.uuid(),
  ledgerVersion: z.coerce.number().int().min(0),
});
export const reopenTripSchema = z.object({ tripId: z.uuid() });
export const setPaidSchema = z.object({
  tripId: z.uuid(),
  settlementId: z.uuid(),
  version: z.coerce.number().int().positive(),
  paid: z.enum(["true", "false"]).transform((value) => value === "true"),
});
