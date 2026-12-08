import { z } from "zod";

export const tripSchema = z.object({ tripId: z.uuid() });

/** How long a new invitation works: never expires, or a number of days. */
export const invitationSchema = tripSchema.extend({
  validDays: z.enum(["0", "1", "7", "30"]).default("7"),
});

export const memberSchema = tripSchema.extend({
  memberId: z.uuid(),
  version: z.coerce.number().int().positive(),
});

export const roleSchema = memberSchema.extend({ role: z.enum(["admin", "member"]) });

const localTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Enter a date and time.");

export const correctionSchema = memberSchema.extend({
  joined: localTime,
  // An empty field means "still on the trip".
  left: z.union([z.literal("").transform(() => undefined), localTime]),
  reason: z
    .string()
    .trim()
    .min(1, "Say why you are changing this.")
    .max(500, "Keep the reason under 500 characters."),
});
