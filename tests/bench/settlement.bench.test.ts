import { describe, it } from "vitest";
import { settle } from "@/domain";

/** Timings only; run with `npm run bench`. */
describe.runIf(process.env.BENCH)("settlement timing", () => {
  it("prints exact and greedy times", { timeout: 120_000 }, () => {
    for (const n of [8, 12, 16, 18, 20, 22, 200]) {
      let seed = n;
      const next = () => (seed = (seed * 48271) % 2147483647);
      const amounts = Array.from({ length: n - 1 }, () => (next() % 200_001) - 100_000 || 1);
      amounts.push(-amounts.reduce((a, b) => a + b, 0));
      const positions = amounts.map((amount, i) => ({ memberId: `m${100 + i}`, amount }));

      const options = n === 22 ? { maxOperations: 22 * 2 ** 22 } : undefined;
      const start = performance.now();
      const result = settle(positions, options);
      const ms = (performance.now() - start).toFixed(1);
      if (!result.ok) throw new Error(result.error.message);
      console.log(`n=${n} ${result.algorithm} transfers=${result.transactionCount} ${ms} ms`);
    }
  });
});
