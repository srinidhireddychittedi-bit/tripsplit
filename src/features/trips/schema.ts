import { z } from "zod";

export const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "THB", "JPY"] as const;

export const TIME_ZONES = [
  "Asia/Kolkata",
  "Asia/Kathmandu",
  "Asia/Dubai",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Europe/London",
  "Europe/Paris",
  "America/New_York",
] as const;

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
