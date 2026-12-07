import { describe, expect, it } from "vitest";
import { buildAllocation } from "@/features/expenses/allocation";
import { fromLocalInput } from "@/lib/datetime";

const person = (id: string, joined: string, left: string | null = null) => ({
  id,
  display_name: id.toUpperCase(),
  joined_at: joined,
  left_at: left,
});

const base = {
  expenseId: "e",
  amount: "100",
  currency: "INR",
  date: "2026-12-04",
  time: "",
  timeZone: "Asia/Kolkata",
  splitType: "equal" as const,
  participants: ["a", "b", "c"],
  exact: {},
  people: [
    person("a", "2026-12-01T00:00:00Z"),
    person("b", "2026-12-01T00:00:00Z"),
    person("c", "2026-12-01T00:00:00Z"),
    person("late", "2026-12-06T00:00:00Z"),
  ],
  adminId: null,
  reason: "",
};

describe("expense form to shares", () => {
  it("splits ₹100 three ways to the paisa", () => {
    const result = buildAllocation(base);
    expect(result.ok && result.shares.map((s) => s.amount)).toEqual([3334, 3333, 3333]);
  });

  it("keeps exact amounts and rejects a total that does not match", () => {
    const exact = { ...base, splitType: "exact" as const, participants: ["a", "b"] };
    const good = buildAllocation({ ...exact, exact: { a: "100", b: "0" } });
    expect(good.ok && good.shares.map((s) => s.amount)).toEqual([10000, 0]);
    expect(buildAllocation({ ...exact, exact: { a: "60", b: "30" } }).ok).toBe(false);
    expect(buildAllocation({ ...exact, exact: { a: "100" } }).ok).toBe(false);
  });

  it("lets only an admin include a late joiner, and marks the override", () => {
    const input = { ...base, participants: ["a", "late"] };
    expect(buildAllocation(input)).toMatchObject({ ok: false });
    const result = buildAllocation({ ...input, adminId: "a", reason: "Booked for all" });
    expect(result.ok && result.shares.map((s) => s.overrideApplied)).toEqual([false, true]);
  });

  it("reads a time of day in the trip's zone", () => {
    expect(fromLocalInput("2026-12-04T09:00", "Asia/Kolkata")).toBe("2026-12-04T03:30:00.000Z");
    expect(fromLocalInput("2026-07-01T12:00", "Europe/London")).toBe("2026-07-01T11:00:00.000Z");
  });
});
