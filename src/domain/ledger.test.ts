import { describe, expect, it } from "vitest";
import { computeBalances, type LedgerExpense } from "./balances";
import { eligibleMembers, isEligible } from "./eligibility";
import { planSettlement } from "./settlement";
import { splitEqual, splitExact } from "./splitting";

describe("eligibility", () => {
  const member = { joinedAt: "2026-12-03T09:00:00+05:30", leftAt: "2026-12-05T18:00:00+05:30" };

  it.each([
    ["2026-12-03T08:59:59.999+05:30", false],
    ["2026-12-03T09:00:00+05:30", true],
    ["2026-12-05T17:59:59.999+05:30", true],
    ["2026-12-05T18:00:00+05:30", false],
  ])("at %s is %s", (at, expected) => {
    expect(isEligible(member, at)).toBe(expected);
  });

  it("compares instants, not text, across time zones", () => {
    expect(isEligible(member, "2026-12-03T03:30:00Z")).toBe(true);
  });

  it("has no end for someone still on the trip", () => {
    expect(isEligible({ ...member, leftAt: null }, "2027-01-01T00:00:00Z")).toBe(true);
  });
});

describe("splitting", () => {
  it("gives leftover paise to the first members in id order", () => {
    expect(splitEqual(100, ["c", "a", "b"])).toEqual([
      { memberId: "a", amount: 34 },
      { memberId: "b", amount: 33 },
      { memberId: "c", amount: 33 },
    ]);
  });

  it("handles fewer paise than people", () => {
    expect(splitEqual(2, ["a", "b", "c"]).map((s) => s.amount)).toEqual([1, 1, 0]);
  });

  it("rejects an empty or repeated list and bad totals", () => {
    expect(() => splitEqual(100, [])).toThrow();
    expect(() => splitEqual(100, ["a", "a"])).toThrow();
    expect(() => splitEqual(0, ["a"])).toThrow();
    expect(() => splitEqual(1.5, ["a"])).toThrow();
  });

  it("reports how far exact amounts are from the total", () => {
    const shares = [
      { memberId: "a", amount: 40 },
      { memberId: "b", amount: 50 },
    ];
    expect(splitExact(100, shares)).toEqual({ ok: false, difference: 10 });
    expect(splitExact(80, shares)).toEqual({ ok: false, difference: -10 });
    expect(splitExact(90, shares)).toEqual({ ok: true, shares });
  });
});

describe("balances", () => {
  const expense = (paidBy: string, amount: number, members: string[]): LedgerExpense => ({
    paidBy,
    amount,
    shares: splitEqual(amount, members),
  });

  it("never counts the payer's own share as a debt to themselves", () => {
    const [a, b] = computeBalances(["a", "b"], [expense("a", 1000, ["a", "b"])]);
    expect(a).toMatchObject({ paid: 1000, consumed: 500, net: 500 });
    expect(b.net).toBe(-500);
  });

  it("leaves people outside a split untouched", () => {
    const [, , c] = computeBalances(["a", "b", "c"], [expense("a", 1000, ["a", "b"])]);
    expect(c).toMatchObject({ paid: 0, consumed: 0, net: 0 });
  });

  it("applies payments that were made to what is outstanding, not to net", () => {
    const [a, b] = computeBalances(
      ["a", "b"],
      [expense("a", 1000, ["a", "b"])],
      [{ from: "b", to: "a", amount: 300 }],
    );
    expect([a.net, a.outstanding, b.net, b.outstanding]).toEqual([500, 200, -500, -200]);
  });

  it("rejects unknown people and shares that do not add up", () => {
    expect(() => computeBalances(["a"], [expense("x", 10, ["a"])])).toThrow();
    expect(() =>
      computeBalances(["a"], [{ paidBy: "a", amount: 10, shares: [{ memberId: "a", amount: 9 }] }]),
    ).toThrow();
  });
});

describe("the brief's sample scenario", () => {
  const joined = "2026-12-01T10:00:00+05:30";
  const members = [
    { id: "aman", joinedAt: joined, leftAt: null },
    { id: "riya", joinedAt: joined, leftAt: null },
    { id: "karan", joinedAt: joined, leftAt: null },
    { id: "neha", joinedAt: "2026-12-06T09:00:00+05:30", leftAt: null },
  ];
  const add = (paidBy: string, amount: number, at: string): LedgerExpense => ({
    paidBy,
    amount,
    shares: splitEqual(amount, eligibleMembers(members, at).map((m) => m.id)),
  });
  const balances = computeBalances(
    members.map((m) => m.id),
    [
      add("aman", 900000, "2026-12-03T14:00:00+05:30"),
      add("riya", 240000, "2026-12-04T20:00:00+05:30"),
      add("karan", 120000, "2026-12-06T11:00:00+05:30"),
    ],
  );

  it("charges Neha only for the scooter", () => {
    const net = Object.fromEntries(balances.map((b) => [b.memberId, b.net]));
    expect(net).toEqual({ aman: 490000, riya: -170000, karan: -290000, neha: -30000 });
  });

  it("settles with three payments to Aman", () => {
    const plan = planSettlement(balances.map((b) => ({ memberId: b.memberId, amount: b.net })));
    expect(plan).toEqual({
      isMinimal: true,
      transfers: [
        { from: "karan", to: "aman", amount: 290000 },
        { from: "neha", to: "aman", amount: 30000 },
        { from: "riya", to: "aman", amount: 170000 },
      ],
    });
  });
});
