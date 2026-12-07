import { describe, expect, it } from "vitest";
import { computeBalances, type LedgerExpense } from "./balances";
import { EXACT_LIMIT, planSettlement, type Position, type Transfer } from "./settlement";
import { splitEqual } from "./splitting";

/** Seeded generator, so a failure can be reproduced. */
function random(seed: number) {
  return (below: number) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % below;
  };
}

const positions = (...amounts: number[]): Position[] =>
  amounts.map((amount, i) => ({ memberId: `m${String(i).padStart(2, "0")}`, amount }));

/** Small values, so zero-sum subgroups actually occur. */
function randomPositions(next: (n: number) => number, size: number) {
  const amounts = Array.from({ length: size - 1 }, () => next(11) - 5);
  amounts.push(-amounts.reduce((a, b) => a + b, 0));
  return positions(...amounts);
}

/** Checks every transfer is legal at the moment it is made and all end square. */
function expectSettles(start: Position[], transfers: Transfer[]) {
  const open = new Map(start.map((p) => [p.memberId, p.amount]));
  for (const { from, to, amount } of transfers) {
    expect(from).not.toBe(to);
    expect(Number.isSafeInteger(amount) && amount > 0).toBe(true);
    expect(amount).toBeLessThanOrEqual(-open.get(from)!);
    expect(amount).toBeLessThanOrEqual(open.get(to)!);
    open.set(from, open.get(from)! + amount);
    open.set(to, open.get(to)! - amount);
  }
  expect([...open.values()].every((v) => v === 0)).toBe(true);
}

/** Independent check: try every way of grouping into zero-sum groups. */
function bruteForceMinimum(amounts: number[]): number {
  let best = 0;
  const place = (i: number, groups: number[]) => {
    if (i === amounts.length) {
      if (groups.every((sum) => sum === 0)) best = Math.max(best, groups.length);
      return;
    }
    for (let g = 0; g < groups.length; g++) {
      groups[g] += amounts[i];
      place(i + 1, groups);
      groups[g] -= amounts[i];
    }
    groups.push(amounts[i]);
    place(i + 1, groups);
    groups.pop();
  };
  place(0, []);
  return amounts.length - best;
}

describe("planSettlement", () => {
  it("needs nothing when everyone is square, including circular debts", () => {
    const shares = (id: string) => [{ memberId: id, amount: 500 }];
    // a owes b, b owes c, c owes a.
    const circle: LedgerExpense[] = [
      { paidBy: "b", amount: 500, shares: shares("a") },
      { paidBy: "c", amount: 500, shares: shares("b") },
      { paidBy: "a", amount: 500, shares: shares("c") },
    ];
    const net = computeBalances(["a", "b", "c"], circle).map((b) => ({
      memberId: b.memberId,
      amount: b.net,
    }));
    expect(planSettlement(net)).toEqual({ transfers: [], isMinimal: true });
  });

  it("finds groups that largest-first matching misses", () => {
    // Largest-first needs 4 payments; {6,-4,-2} and {5,-5} need 3.
    const input = positions(6, 5, -5, -4, -2);
    const { transfers } = planSettlement(input);
    expect(transfers).toHaveLength(3);
    expectSettles(input, transfers);
  });

  it("matches a brute-force minimum on 600 random groups of up to 7", () => {
    const next = random(1);
    for (let run = 0; run < 600; run++) {
      const input = randomPositions(next, 2 + next(6));
      const { transfers, isMinimal } = planSettlement(input);
      expectSettles(input, transfers);
      expect(isMinimal).toBe(true);
      const open = input.map((p) => p.amount).filter((a) => a !== 0);
      expect(transfers).toHaveLength(bruteForceMinimum(open));
    }
  });

  it("ignores input order", () => {
    const next = random(2);
    for (let run = 0; run < 100; run++) {
      const input = randomPositions(next, 9);
      expect(planSettlement([...input].reverse())).toEqual(planSettlement(input));
    }
  });

  it("stays exact at the limit and falls back above it", () => {
    for (const [size, minimal] of [
      [EXACT_LIMIT, true],
      [EXACT_LIMIT + 1, false],
      [60, false],
    ] as const) {
      const next = random(size);
      const amounts = Array.from({ length: size - 1 }, () => 1 + next(100_000));
      amounts.push(-amounts.reduce((a, b) => a + b, 0));
      const input = positions(...amounts);
      const plan = planSettlement(input);
      expect(plan.isMinimal).toBe(minimal);
      expect(plan.transfers.length).toBeLessThan(size);
      expectSettles(input, plan.transfers);
    }
  });

  it("rejects balances that do not add up to zero", () => {
    expect(() => planSettlement(positions(5, -4))).toThrow(/zero/);
  });
});

describe("whole ledger invariants over random trips", () => {
  it("shares sum to totals, balances to zero, and the plan clears them", () => {
    const next = random(3);
    for (let run = 0; run < 300; run++) {
      const ids = Array.from({ length: 2 + next(9) }, (_, i) => `m${i}`);
      const expenses = Array.from({ length: next(25) }, (): LedgerExpense => {
        const amount = 1 + next(5_000_000);
        const included = ids.filter(() => next(3) > 0);
        const shares = splitEqual(amount, included.length ? included : [ids[0]]);
        expect(shares.reduce((a, s) => a + s.amount, 0)).toBe(amount);
        const values = shares.map((s) => s.amount);
        expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1);
        return { paidBy: ids[next(ids.length)], amount, shares };
      });
      const balances = computeBalances(ids, expenses);
      expect(balances.reduce((a, b) => a + b.net, 0)).toBe(0);
      const open = balances.map((b) => ({ memberId: b.memberId, amount: b.outstanding }));
      expectSettles(open, planSettlement(open).transfers);
    }
  });
});
