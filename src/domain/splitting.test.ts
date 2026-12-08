import { describe, expect, it } from "vitest";
import { splitEqual, splitExact } from "./splitting";

const amounts = (shares: { amount: number }[]) => shares.map((s) => s.amount);
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe("splitEqual", () => {
  it("gives the leftover paise to the first members in id order", () => {
    // ₹100.00 over three: one extra paisa, to "a".
    expect(splitEqual(10000, ["c", "a", "b"])).toEqual([
      { memberId: "a", amount: 3334 },
      { memberId: "b", amount: 3333 },
      { memberId: "c", amount: 3333 },
    ]);
    // ₹0.05 over three: two leftover paise.
    expect(amounts(splitEqual(5, ["x", "y", "z"]))).toEqual([2, 2, 1]);
  });

  it("leaves someone with zero when the total is smaller than the group", () => {
    expect(amounts(splitEqual(2, ["a", "b", "c"]))).toEqual([1, 1, 0]);
  });

  it("gives one person the whole amount", () => {
    expect(splitEqual(999, ["solo"])).toEqual([{ memberId: "solo", amount: 999 }]);
  });

  it("does not depend on the order people are listed in", () => {
    expect(splitEqual(1001, ["b", "c", "a"])).toEqual(splitEqual(1001, ["a", "b", "c"]));
  });

  it("always adds up exactly, with shares at most one paisa apart", () => {
    const people = ["p1", "p2", "p3", "p4", "p5", "p6", "p7"];
    for (let total = 1; total <= 500; total++) {
      for (let size = 1; size <= people.length; size++) {
        const shares = amounts(splitEqual(total, people.slice(0, size)));
        expect(sum(shares)).toBe(total);
        expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
      }
    }
  });

  it("refuses a bad total or a bad list of people", () => {
    expect(() => splitEqual(0, ["a"])).toThrow(RangeError);
    expect(() => splitEqual(-100, ["a"])).toThrow(RangeError);
    expect(() => splitEqual(10.5, ["a"])).toThrow();
    expect(() => splitEqual(100, [])).toThrow(/at least one person/);
    expect(() => splitEqual(100, ["a", "a"])).toThrow(/listed twice/);
  });
});

describe("splitExact", () => {
  it("accepts amounts that match the total, sorted by id, zero included", () => {
    const result = splitExact(1000, [
      { memberId: "b", amount: 1000 },
      { memberId: "a", amount: 0 },
    ]);
    expect(result).toEqual({
      ok: true,
      shares: [
        { memberId: "a", amount: 0 },
        { memberId: "b", amount: 1000 },
      ],
    });
  });

  it("reports how far the entered amounts are from the total, never adjusting them", () => {
    expect(splitExact(1000, [{ memberId: "a", amount: 900 }])).toEqual({ ok: false, difference: 100 });
    expect(splitExact(1000, [{ memberId: "a", amount: 1200 }])).toEqual({ ok: false, difference: -200 });
  });

  it("refuses negative, fractional or duplicated amounts", () => {
    expect(() => splitExact(1000, [{ memberId: "a", amount: -1 }])).toThrow(/negative/);
    expect(() => splitExact(1000, [{ memberId: "a", amount: 999.5 }])).toThrow();
    expect(() =>
      splitExact(1000, [
        { memberId: "a", amount: 500 },
        { memberId: "a", amount: 500 },
      ]),
    ).toThrow(/listed twice/);
  });
});
