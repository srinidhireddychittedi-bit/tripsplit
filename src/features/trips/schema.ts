import { z } from "zod";
import { CURRENCIES, TIME_ZONES } from "./options";

const name = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter ${label}.`)
    .max(120, `Keep ${label} under 120 characters.`);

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
  .refine((trip) => trip.endDate >= trip.startDate, {
    message: "The trip cannot end before it starts.",
    path: ["endDate"],
  });

export const tripSettingsSchema = z
  .object({
    tripId: z.uuid(),
    version: z.coerce.number().int().positive(),
    name: name("a trip name"),
    startDate: z.iso.date("Pick a start date."),
    endDate: z.iso.date("Pick an end date."),
  })
  .refine((trip) => trip.endDate >= trip.startDate, {
    message: "The trip cannot end before it starts.",
    path: ["endDate"],
  });
