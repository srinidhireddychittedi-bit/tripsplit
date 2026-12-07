import type { Position, SettlementTransfer, Verification } from "./types";

/**
 * Independently checks a proposed settlement against the starting balances. It
 * deliberately shares no code with the algorithm that produced the transfers.
 */
export function verifySettlement(
  balances: readonly Position[],
  transfers: readonly SettlementTransfer[],
): Verification {
  const errors: string[] = [];
  const open = new Map(balances.map((b) => [b.memberId, b.amount]));
  if (open.size !== balances.length) errors.push("A member is listed twice.");

  let sent = 0;
  let received = 0;
  for (const { from, to, amount } of transfers) {
    const payer = open.get(from);
    const payee = open.get(to);
    if (payer === undefined || payee === undefined) {
      errors.push(`Unknown member in ${from} -> ${to}.`);
      continue;
    }
    if (from === to) errors.push(`${from} cannot pay themselves.`);
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      errors.push(`Invalid amount ${amount}.`);
      continue;
    }
    if (amount > -payer) errors.push(`${from} would overpay.`);
    if (amount > payee) errors.push(`${to} would be overpaid.`);
    open.set(from, open.get(from)! + amount);
    open.set(to, open.get(to)! - amount);
    sent += amount;
    received += amount;
  }

  const owed = balances.reduce((total, b) => total + Math.max(0, b.amount), 0);
  if (sent !== received || (errors.length === 0 && sent !== owed)) {
    errors.push("Transfers do not match what is owed.");
  }
  const finalBalances = [...open].map(([memberId, amount]) => ({ memberId, amount }));
  if (finalBalances.some((b) => b.amount !== 0)) errors.push("Someone is not settled.");

  return { ok: errors.length === 0, errors, finalBalances };
}
