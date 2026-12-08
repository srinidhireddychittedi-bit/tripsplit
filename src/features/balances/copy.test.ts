import { describe, expect, it } from "vitest";
import {
  balanceLabel,
  canChangeSettlement,
  closedSummary,
  isActiveAdmin,
  planSummary,
  settlementStep,
} from "./copy";

const money = (minor: number) => `₹${(minor / 100).toFixed(2)}`;
const admin = { id: "a", role: "admin", left_at: null };
const payer = { id: "p", role: "member", left_at: null };
const receiver = { id: "r", role: "member", left_at: null };
const other = { id: "o", role: "member", left_at: null };
const unpaid = { from_member_id: "p", to_member_id: "r", status: "unpaid" };
const paid = { ...unpaid, status: "paid" };

describe("isActiveAdmin", () => {
  it("is true only for an admin who has not left", () => {
    expect(isActiveAdmin(admin)).toBe(true);
    expect(isActiveAdmin({ ...admin, left_at: "2026-12-01T00:00:00Z" })).toBe(false);
    expect(isActiveAdmin(payer)).toBe(false);
    expect(isActiveAdmin(null)).toBe(false);
  });
});

describe("canChangeSettlement", () => {
  it("allows nothing while the trip is open", () => {
    expect(canChangeSettlement(admin, unpaid, false)).toBe(false);
    expect(canChangeSettlement(receiver, unpaid, false)).toBe(false);
  });

  it("lets admins and the receiver mark either way", () => {
    for (const s of [unpaid, paid]) {
      expect(canChangeSettlement(admin, s, true)).toBe(true);
      expect(canChangeSettlement(receiver, s, true)).toBe(true);
    }
  });

  it("lets the payer mark paid but not undo it", () => {
    expect(canChangeSettlement(payer, unpaid, true)).toBe(true);
    expect(canChangeSettlement(payer, paid, true)).toBe(false);
  });

  it("refuses everyone else", () => {
    expect(canChangeSettlement(other, unpaid, true)).toBe(false);
    expect(canChangeSettlement(undefined, unpaid, true)).toBe(false);
  });
});

describe("wording", () => {
  it("describes a balance", () => {
    expect(balanceLabel(5000, money)).toBe("gets back ₹50.00");
    expect(balanceLabel(-2000, money)).toBe("owes ₹20.00");
    expect(balanceLabel(0, money)).toBe("square");
  });

  it("summarises a closed trip", () => {
    expect(closedSummary(0, 0)).toMatch(/nobody owes/);
    expect(closedSummary(3, 0)).toMatch(/every payment is marked as paid/);
    expect(closedSummary(3, 2)).toMatch(/2 payment\(s\) still/);
  });

  it("summarises the plan and only claims minimal when it is", () => {
    expect(planSummary(0, true)).toBe("Everyone is square.");
    expect(planSummary(2, true)).toMatch(/fewest possible/);
    expect(planSummary(2, false)).not.toMatch(/fewest/);
  });

  it("picks the settlement step", () => {
    expect(settlementStep(false, 0)).toBe(0);
    expect(settlementStep(false, 4)).toBe(1);
    expect(settlementStep(true, 0)).toBe(2);
  });
});
