import { z } from "zod";

export const MODES = {
  car_cab: "Car / cab",
  bus: "Bus",
  train: "Train",
  flight: "Flight",
  bike: "Bike / two-wheeler",
  walk: "Walking",
} as const;

const empty = z.literal("").transform(() => undefined);
const localTime = z.union([
  empty,
  z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Enter a date and time."),
]);
const notes = z.string().trim().max(2000, "Keep notes under 2000 characters.");

const routeSchema = z.object({
  tripId: z.uuid(),
  routeVersion: z.coerce.number().int().positive(),
});

const stopFields = {
  name: z
    .string()
    .trim()
    .min(1, "Name the place.")
    .max(120, "Keep the name under 120 characters."),
  arrival: localTime,
  departure: localTime,
  // Typed in hours, stored in whole minutes.
  stayHours: z.union([
    empty,
    z.coerce
      .number("Enter the stay in hours.")
      .min(0, "A stay cannot be negative.")
      .max(8760, "That stay is too long.")
      .transform((hours) => Math.round(hours * 60)),
  ]),
  notes,
};

const inOrder = (stop: { arrival?: string; departure?: string }) =>
  !stop.arrival || !stop.departure || stop.departure >= stop.arrival;
const ORDER = { message: "Departure cannot be before arrival." };

export const addStopSchema = routeSchema
  .extend({ ...stopFields, position: z.coerce.number().int().min(0) })
  .refine(inOrder, ORDER);
export const updateStopSchema = routeSchema
  .extend({ ...stopFields, stopId: z.uuid() })
  .refine(inOrder, ORDER);
export const stopSchema = routeSchema.extend({ stopId: z.uuid() });
export const moveStopSchema = stopSchema.extend({ to: z.coerce.number().int().min(0) });
export const segmentSchema = routeSchema.extend({
  segmentId: z.uuid(),
  mode: z.union([empty, z.enum(Object.keys(MODES) as [keyof typeof MODES])]),
  notes,
});
