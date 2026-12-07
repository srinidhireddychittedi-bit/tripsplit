import { addMinor } from "./money";
import type { Minor } from "./types";

export type SpendRecord = { amount: Minor; category: string; date: string };

export type SpendSummary = {
  total: Minor;
  /** Largest first. */
  byCategory: { category: string; amount: Minor }[];
  /** Oldest first; days without spending are left out. */
  byDay: { date: string; amount: Minor }[];
};

/** Totals for the trip summary. `date` is a calendar date in the trip's zone. */
export function summarizeSpending(records: readonly SpendRecord[]): SpendSummary {
  const group = (key: (record: SpendRecord) => string) => {
    const totals = new Map<string, Minor>();
    for (const record of records) {
      totals.set(key(record), addMinor(totals.get(key(record)) ?? 0, record.amount));
    }
    return [...totals];
  };
  return {
    total: addMinor(...records.map((r) => r.amount)),
    byCategory: group((r) => r.category)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category)),
    byDay: group((r) => r.date)
      .map(([date, amount]) => ({ date, amount }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}
