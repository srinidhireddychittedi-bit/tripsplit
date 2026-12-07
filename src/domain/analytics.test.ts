import { describe, expect, it } from "vitest";
import { summarizeSpending } from "./analytics";

describe("summarizeSpending", () => {
  it("totals by category and by day without losing a paisa", () => {
    const result = summarizeSpending([
      { amount: 10001, category: "food", date: "2026-12-04" },
      { amount: 900000, category: "stay", date: "2026-12-03" },
      { amount: 2, category: "food", date: "2026-12-03" },
    ]);
    expect(result.total).toBe(910003);
    expect(result.byCategory).toEqual([
      { category: "stay", amount: 900000 },
      { category: "food", amount: 10003 },
    ]);
    expect(result.byDay).toEqual([
      { date: "2026-12-03", amount: 900002 },
      { date: "2026-12-04", amount: 10001 },
    ]);
  });

  it("handles no spending", () => {
    expect(summarizeSpending([])).toEqual({ total: 0, byCategory: [], byDay: [] });
  });
});
