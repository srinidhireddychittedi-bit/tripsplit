import { z } from "zod";
import { CURRENCIES, TIME_ZONES } from "./options";

const name = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter ${label}.`)
    .max(120, `Keep ${label} under 120 characters.`);

const endsAfterStart = (trip: { startDate: string; endDate: string }) =>
  trip.endDate >= trip.startDate;
const END_BEFORE_START = { message: "The trip cannot end before it starts.", path: ["endDate"] };

export const newTripSchema = z
  .object({
    name: name("a trip name"),
    origin: name("the starting place"),
    destination: name("the destination"),
    startDate: z.iso.date("Pick a start date."),
    endDate: z.iso.date("Pick an end date."),
    currency: z.enum(CURRENCIES),
    timeZone: z.enum(TIME_ZONES),
  })
  .refine(endsAfterStart, END_BEFORE_START);

export const tripSettingsSchema = z
  .object({
    tripId: z.uuid(),
    version: z.coerce.number().int().positive(),
    name: name("a trip name"),
    startDate: z.iso.date("Pick a start date."),
    endDate: z.iso.date("Pick an end date."),
  })
  .refine(endsAfterStart, END_BEFORE_START);
