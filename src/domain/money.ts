/**
 * Money is a whole number of minor units (paise for INR). Nothing here
 * multiplies or divides a decimal amount: input is parsed as text and output is
 * formatted from text.
 */
import type { CurrencyConfig, Minor } from "./types";

export type { Minor };

/** Matches the database limit on an expense. */
export const MAX_AMOUNT_MINOR: Minor = 1_000_000_000_000;

const NO_DECIMALS = ["CLP", "ISK", "JPY", "KRW", "PYG", "UGX", "VND"];
const THREE_DECIMALS = ["BHD", "IQD", "JOD", "KWD", "LYD", "OMR", "TND"];

export function currencyExponent(currency: string): number {
  if (NO_DECIMALS.includes(currency)) return 0;
  if (THREE_DECIMALS.includes(currency)) return 3;
  return 2;
}

export function currencyConfig(code: string): CurrencyConfig {
  if (!/^[A-Z]{3}$/.test(code)) throw new RangeError(`Invalid currency: ${code}`);
  return { code, exponent: currencyExponent(code) };
}

/** Adds, refusing to lose precision. */
export function addMinor(...values: readonly Minor[]): Minor {
  return values.reduce((total, value) => {
    assertMinor(value);
    const next = total + value;
    assertMinor(next);
    return next;
  }, 0);
}

export function subtractMinor(a: Minor, b: Minor): Minor {
  return addMinor(a, -b);
}

export function assertMinor(value: number): asserts value is Minor {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`Not a whole number of minor units: ${value}`);
  }
}

/** Digits, optionally grouped as 1,234,567 or the Indian 12,34,567. */
const WHOLE = /^(\d+|\d{1,3}(,\d{3})+|\d{1,2}(,\d{2})*,\d{3})$/;

export type ParsedAmount =
  | { ok: true; minor: Minor }
  | { ok: false; error: string };

/** Parses what a person typed, rejecting anything that would need rounding. */
export function parseAmount(
  input: string,
  currency = "INR",
  { allowZero = false } = {},
): ParsedAmount {
  const exponent = currencyExponent(currency);
  const [whole, fraction = "", ...rest] = input.trim().split(".");
  if (rest.length > 0 || !WHOLE.test(whole) || !/^\d*$/.test(fraction)) {
    return { ok: false, error: "Enter an amount such as 1200 or 1200.50." };
  }
  if (fraction.length > exponent) {
    return {
      ok: false,
      error:
        exponent === 0
          ? `${currency} has no decimal places.`
          : `Use at most ${exponent} decimal places.`,
    };
  }
  const minor = Number(whole.replaceAll(",", "") + fraction.padEnd(exponent, "0"));
  if (minor === 0 && !allowZero) {
    return { ok: false, error: "Amount must be more than zero." };
  }
  if (minor > MAX_AMOUNT_MINOR) {
    return { ok: false, error: "That amount is too large." };
  }
  return { ok: true, minor };
}

/** Minor units as a plain decimal string, for example -5 -> "-0.05". */
export function toDecimalString(minor: Minor, currency = "INR"): string {
  assertMinor(minor);
  const exponent = currencyExponent(currency);
  const digits = String(Math.abs(minor)).padStart(exponent + 1, "0");
  const sign = minor < 0 ? "-" : "";
  if (exponent === 0) return sign + digits;
  return `${sign}${digits.slice(0, -exponent)}.${digits.slice(-exponent)}`;
}

export function formatMoney(minor: Minor, currency = "INR"): string {
  const exponent = currencyExponent(currency);
  const format = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: exponent,
    maximumFractionDigits: exponent,
  });
  // Intl formats a decimal string exactly.
  return format.format(toDecimalString(minor, currency) as `${number}`);
}
