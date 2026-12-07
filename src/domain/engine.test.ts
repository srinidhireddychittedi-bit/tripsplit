import { describe, expect, it } from "vitest";
import {
  addMinor,
  allocateExpense,
  calculateBalances,
  currencyConfig,
  evaluateEligibility,
  parseAmount,
  settle,
  subtractMinor,
  verifySettlement,
  type ExpenseWhen,
  type Member,
  type ParticipationOverride,
} from ".";

const TZ = "Asia/Kolkata";
const at = (value: string): ExpenseWhen => ({ precision: "timestamp", at: value });
const on = (date: string): ExpenseWhen => ({ precision: "date", date });

// Joins 3 Dec 23:30 IST (18:00 UTC) and leaves 6 Dec 00:15 IST (5 Dec in UTC).
const visitor: Member = {
  id: "v",
  periods: [{ joinedAt: "2026-12-03T18:00:00Z", leftAt: "2026-12-05T18:45:00Z" }],
};
const status = (when: ExpenseWhen, member = visitor, timeZone = TZ) =>
  evaluateEligibility({ member, when, timeZone, expenseId: "e1" }).status;

describe("money arithmetic", () => {
  it("adds and subtracts exactly and refuses overflow or fractions", () => {
    expect(addMinor(10050, 1, 2)).toBe(10053);
    expect(subtractMinor(100, 250)).toBe(-150);
    expect(parseAmount("100.50")).toEqual({ ok: true, minor: 10050 });
    expect(parseAmount("0", "INR", { allowZero: true })).toEqual({ ok: true, minor: 0 });
    expect(() => addMinor(Number.MAX_SAFE_INTEGER, 1)).toThrow(RangeError);
    expect(() => addMinor(0.5)).toThrow(RangeError);
    for (const input of ["NaN", "Infinity", "1e400"]) expect(parseAmount(input).ok).toBe(false);
  });

  it("describes a currency", () => {
    expect(currencyConfig("INR")).toEqual({ code: "INR", exponent: 2 });
    expect(() => currencyConfig("rs")).toThrow(RangeError);
  });
});

describe("eligibility reasons", () => {
  it("uses exact instants for timestamps", () => {
    expect(status(at("2026-12-03T17:59:00Z"))).toBe("joined_later");
    expect(status(at("2026-12-03T18:00:00Z"))).toBe("eligible");
    expect(status(at("2026-12-05T18:45:00Z"))).toBe("left_earlier");
  });

  it("includes the whole joining and departure days for date-only costs, in trip time", () => {
    expect(status(on("2026-12-02"))).toBe("joined_later");
    expect(status(on("2026-12-03"))).toBe("eligible");
    expect(status(on("2026-12-06"))).toBe("eligible");
    expect(status(on("2026-12-07"))).toBe("left_earlier");
    // The same instants fall on different days in another zone.
    expect(status(on("2026-12-06"), visitor, "UTC")).toBe("left_earlier");
  });

  it("has no end without a departure, and handles a rejoin gap", () => {
    const open: Member = { id: "o", periods: [{ joinedAt: "2026-12-01T00:00:00Z", leftAt: null }] };
    expect(status(on("2030-01-01"), open)).toBe("eligible");
    const twice: Member = {
      id: "t",
      periods: [
        { joinedAt: "2026-12-01T00:00:00Z", leftAt: "2026-12-02T00:00:00Z" },
        { joinedAt: "2026-12-08T00:00:00Z", leftAt: null },
      ],
    };
    expect(status(on("2026-12-05"), twice)).toBe("left_earlier");
    expect(status(on("2026-12-09"), twice)).toBe("eligible");
  });

  const override: ParticipationOverride = {
    memberId: "v",
    expenseId: "e1",
    reason: "Booked in advance for everyone",
    authorizedBy: "admin",
    authorizedAt: "2026-12-04T00:00:00Z",
  };
  const withOverride = (value: ParticipationOverride, when = on("2026-12-01")) =>
    evaluateEligibility({
      member: visitor,
      when,
      timeZone: TZ,
      expenseId: "e1",
      overrides: [value],
    });

  it("includes someone only through a matching, complete override", () => {
    expect(withOverride(override)).toMatchObject({ included: true, status: "override", override });
    expect(withOverride({ ...override, expenseId: "other" }).included).toBe(false);
    expect(withOverride({ ...override, memberId: "other" }).included).toBe(false);
    expect(withOverride(override, on("2026-12-04")).status).toBe("eligible");
    expect(() => withOverride({ ...override, reason: " " })).toThrow(RangeError);
  });

  it("rejects impossible periods and dates", () => {
    const backwards: Member = {
      id: "b",
      periods: [{ joinedAt: "2026-12-05T00:00:00Z", leftAt: "2026-12-04T00:00:00Z" }],
    };
    expect(() => status(on("2026-12-05"), backwards)).toThrow(/before joining/);
    expect(() => status(on("2026-02-30"))).toThrow(/Invalid date/);
  });
});

describe("allocateExpense", () => {
  const members: Member[] = ["a", "b", "c"].map((id) => ({
    id,
    periods: [{ joinedAt: "2026-12-01T00:00:00Z", leftAt: null }],
  }));
  const allocate = (changes: Partial<Parameters<typeof allocateExpense>[0]>) =>
    allocateExpense({
      expenseId: "e1",
      total: 10000,
      method: "equal",
      participants: [{ memberId: "c" }, { memberId: "a" }, { memberId: "b" }],
      members: [...members, visitor],
      when: on("2026-12-04"),
      timeZone: TZ,
      ...changes,
    });
  const code = (result: ReturnType<typeof allocate>) => (result.ok ? "ok" : result.error.code);

  it("splits ₹100 three ways in id order", () => {
    const result = allocate({});
    expect(result.ok && result.shares.map((s) => [s.memberId, s.amount])).toEqual([
      ["a", 3334],
      ["b", 3333],
      ["c", 3333],
    ]);
  });

  it("keeps exact amounts as entered, including zero", () => {
    const result = allocate({
      method: "exact",
      participants: [
        { memberId: "a", amount: 10000 },
        { memberId: "b", amount: 0 },
      ],
    });
    expect(result.ok && result.shares.map((s) => s.amount)).toEqual([10000, 0]);
  });

  it("explains each rejection", () => {
    expect(code(allocate({ total: 0 }))).toBe("invalid_total");
    expect(code(allocate({ participants: [] }))).toBe("no_participants");
    expect(code(allocate({ participants: [{ memberId: "a" }, { memberId: "a" }] }))).toBe(
      "duplicate_participant",
    );
    expect(code(allocate({ participants: [{ memberId: "z" }] }))).toBe("unknown_member");
    expect(code(allocate({ method: "exact", participants: [{ memberId: "a" }] }))).toBe(
      "invalid_amount",
    );
    expect(code(allocate({ participants: [{ memberId: "a", amount: 1 }] }))).toBe("invalid_amount");
    expect(
      allocate({ method: "exact", participants: [{ memberId: "a", amount: 9000 }] }),
    ).toMatchObject({ error: { code: "total_mismatch", difference: 1000 } });
  });

  it("refuses an ineligible person unless an override says otherwise", () => {
    const base = { participants: [{ memberId: "a" }, { memberId: "v" }], when: on("2026-12-02") };
    expect(allocate(base)).toMatchObject({
      error: { code: "ineligible_member", memberIds: ["v"] },
    });
    const result = allocate({
      ...base,
      overrides: [
        {
          memberId: "v",
          expenseId: "e1",
          reason: "Asked to share",
          authorizedBy: "a",
          authorizedAt: "2026-12-02T00:00:00Z",
        },
      ],
    });
    expect(result.ok && result.shares.map((s) => s.overrideApplied)).toEqual([false, true]);
  });
});

describe("calculateBalances", () => {
  const shares = [
    { memberId: "a", amount: 50 },
    { memberId: "b", amount: 50 },
  ];

  it("leaves planned costs out and reports totals", () => {
    const result = calculateBalances(
      ["a", "b"],
      [
        { paidBy: "a", amount: 100, shares },
        { paidBy: "b", amount: 100, shares, status: "planned" },
      ],
    );
    expect(result).toMatchObject({ ok: true, totalCost: 100, totalPayable: 50, totalReceivable: 50 });
  });

  it("covers a payer who took no part", () => {
    const result = calculateBalances(
      ["a", "b"],
      [{ paidBy: "a", amount: 100, shares: [{ memberId: "b", amount: 100 }] }],
    );
    expect(result.ok && result.balances.map((b) => b.net)).toEqual([100, -100]);
  });

  it("returns an error instead of figures that do not add up", () => {
    expect(calculateBalances(["a", "b"], [{ paidBy: "a", amount: 101, shares }])).toMatchObject({
      ok: false,
      error: { code: "invalid_ledger" },
    });
  });
});

describe("settlement result and verifier", () => {
  const balances = [
    { memberId: "a", amount: 70 },
    { memberId: "b", amount: -30 },
    { memberId: "c", amount: -40 },
    { memberId: "d", amount: 0 },
  ];

  it("reports the method used and the final balances", () => {
    expect(settle(balances)).toMatchObject({
      ok: true,
      algorithm: "exact",
      isMinimal: true,
      verified: true,
      transactionCount: 2,
      originalBalances: balances,
    });
  });

  it("falls back when the budget is too small, without claiming optimality", () => {
    const result = settle(balances, { maxOperations: 1 });
    expect(result).toMatchObject({ ok: true, algorithm: "greedy", isMinimal: false, verified: true });
  });

  it("returns structured errors for bad input", () => {
    const error = (input: typeof balances) => {
      const result = settle(input);
      return result.ok ? "ok" : result.error.code;
    };
    expect(error([...balances, { memberId: "a", amount: 0 }])).toBe("duplicate_member");
    expect(error([{ memberId: "a", amount: 0.5 }])).toBe("unsafe_amount");
    expect(error([{ memberId: "a", amount: 1 }])).toBe("unbalanced");
  });

  it.each([
    ["self transfer", [{ from: "b", to: "b", amount: 30 }]],
    ["zero amount", [{ from: "b", to: "a", amount: 0 }]],
    ["overpayment", [{ from: "b", to: "a", amount: 31 }]],
    ["unknown member", [{ from: "z", to: "a", amount: 30 }]],
    ["incomplete", [{ from: "b", to: "a", amount: 30 }]],
  ])("rejects a plan with %s", (_, transfers) => {
    expect(verifySettlement(balances, transfers).ok).toBe(false);
  });
});
