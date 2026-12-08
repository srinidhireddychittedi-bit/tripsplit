import { describe, expect, it } from "vitest";
import { deleteExpenseSchema, expenseSchema } from "@/features/expenses/schema";

const TRIP = "2f1c7a52-9c3e-4a8e-9a55-0b7f3f2d1c4a";
const EXPENSE = "6b0d1c4e-2a3f-4b5c-8d9e-0f1a2b3c4d5e";
const PAYER = "9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d";

const form = {
  tripId: TRIP,
  expenseId: EXPENSE,
  version: "",
  title: "  Dinner  ",
  amount: "1,200.50",
  category: "food",
  date: "2026-12-10",
  time: "",
  paidBy: PAYER,
  splitType: "equal",
  notes: "",
};

/** The first error message for a form with these changes. */
const errorFor = (changes: Record<string, unknown>) => {
  const result = expenseSchema.safeParse({ ...form, ...changes });
  return result.success ? null : result.error.issues[0].message;
};

describe("expense form validation", () => {
  it("accepts a new expense, trims the title and has no version yet", () => {
    const result = expenseSchema.parse(form);
    expect(result).toMatchObject({ title: "Dinner", version: null, splitType: "equal", reason: "" });
    expect(result.isFixed).toBeUndefined();
  });

  it("reads the version of an expense being edited", () => {
    expect(expenseSchema.parse({ ...form, version: "3" }).version).toBe(3);
    expect(errorFor({ version: "0" })).not.toBeNull();
    expect(errorFor({ version: "abc" })).not.toBeNull();
  });

  it("explains a missing title, date, payer or bad time", () => {
    expect(errorFor({ title: "   " })).toBe("Say what this was for.");
    expect(errorFor({ title: "x".repeat(121) })).toBe("Keep the title under 120 characters.");
    expect(errorFor({ date: "" })).toBe("Pick a date.");
    expect(errorFor({ date: "2026-02-30" })).toBe("Pick a date.");
    expect(errorFor({ paidBy: "" })).toBe("Pick who paid.");
    expect(errorFor({ time: "7pm" })).toBe("Enter a valid time.");
    expect(errorFor({ time: "19:30" })).toBeNull();
  });

  it("refuses unknown categories and split types, and ids that are not UUIDs", () => {
    expect(errorFor({ category: "bribes" })).not.toBeNull();
    expect(errorFor({ splitType: "percent" })).not.toBeNull();
    expect(errorFor({ tripId: "1; drop table trips" })).not.toBeNull();
  });

  it("needs the version to delete, so a stale page cannot delete a changed expense", () => {
    expect(deleteExpenseSchema.safeParse({ tripId: TRIP, expenseId: EXPENSE, version: "2" }).success).toBe(true);
    expect(deleteExpenseSchema.safeParse({ tripId: TRIP, expenseId: EXPENSE, version: "" }).success).toBe(false);
  });
});
