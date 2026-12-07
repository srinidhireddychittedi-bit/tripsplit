/** The financial engine's public surface. */
export * from "./types";
export * from "./money";
export { dateInTimeZone, eligibleMembers, evaluateEligibility, isEligible } from "./eligibility";
export type { EligibilityResult, EligibilityStatus } from "./eligibility";
export { allocateExpense, compareIds, splitEqual, splitExact } from "./splitting";
export type { Allocation, AllocationError, ExactSplit } from "./splitting";
export { calculateBalances, computeBalances } from "./balances";
export type { BalanceSheet } from "./balances";
export { DEFAULT_MAX_OPERATIONS, EXACT_LIMIT, planSettlement, settle } from "./settlement";
export type { SettlementError, SettlementOptions, SettlementPlan } from "./settlement";
export { verifySettlement } from "./verification";
