import { z } from "zod";

export const CATEGORIES = {
  stay: "Stay",
  food: "Food",
  transport: "Transport",
  activities: "Activities",
  shopping: "Shopping",
  other: "Other",
} as const;

export const categoryLabel = (category: string) =>
  CATEGORIES[category as keyof typeof CATEGORIES] ?? category;

export const expenseSchema = z.object({
  tripId: z.uuid(),
  expenseId: z.uuid(),
  // Empty for a new expense.
  version: z.union([
    z.literal("").transform(() => null),
    z.coerce.number().int().positive(),
  ]),
  title: z
    .string()
    .trim()
    .min(1, "Say what this was for.")
    .max(120, "Keep the title under 120 characters."),
  amount: z.string(),
  category: z.enum(Object.keys(CATEGORIES) as [keyof typeof CATEGORIES]),
  date: z.iso.date("Pick a date."),
  time: z.union([z.literal(""), z.string().regex(/^\d{2}:\d{2}$/, "Enter a valid time.")]),
  paidBy: z.uuid("Pick who paid."),
  splitType: z.enum(["equal", "exact"]),
  isFixed: z.literal("on").optional(),
  notes: z.string().trim().max(2000, "Keep notes under 2000 characters."),
  reason: z.string().trim().max(500, "Keep the reason under 500 characters.").default(""),
});

export const deleteExpenseSchema = z.object({
  tripId: z.uuid(),
  expenseId: z.uuid(),
  version: z.coerce.number().int().positive(),
});
