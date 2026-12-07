import { describe, expect, it } from "vitest";
import { settlementPosition } from "@/features/balances/position";

const members = ["a", "b", "c"];
const expenses = [
  {
    id: "e1",
    paidBy: "a",
    amount: 900,
    shares: members.map((memberId) => ({ memberId, amount: 300 })),
  },
];
const paid = (from: string, amount: number, status = "paid") => ({
  from_member_id: from,
  to_member_id: "a",
  amount_minor: amount,
  status,
});

describe("settlementPosition", () => {
  it("suggests what is owed", () => {
    expect(settlementPosition(members, expenses, [])?.plan.transfers).toEqual([
      { from: "b", to: "a", amount: 300 },
      { from: "c", to: "a", amount: 300 },
    ]);
  });

  it("counts payments already made, but not pending ones", () => {
    const position = settlementPosition(members, expenses, [
      paid("b", 300),
      paid("c", 300, "pending"),
    ]);
    expect(position?.plan.transfers).toEqual([{ from: "c", to: "a", amount: 300 }]);
    expect(position?.balances.find((b) => b.memberId === "b")?.outstanding).toBe(0);
  });

  it("reverses an overpayment left by a later change", () => {
    expect(settlementPosition(members, [], [paid("b", 100)])?.plan.transfers).toEqual([
      { from: "a", to: "b", amount: 100 },
    ]);
  });

  it("returns nothing for figures that do not reconcile", () => {
    const broken = [{ ...expenses[0], amount: 901 }];
    expect(settlementPosition(members, broken, [])).toBeNull();
  });
});
