import { describe, expect, it } from "vitest";
import { formatMoney, parseAmount, toDecimalString } from "./money";

describe("parseAmount", () => {
  it.each([
    ["1200", 120000],
    ["1200.5", 120050],
    ["1200.", 120000],
    [" 0.07 ", 7],
    // Values that go wrong with parseFloat(x) * 100.
    ["1.15", 115],
    ["4.35", 435],
    ["1,234.50", 123450],
    ["1,00,000", 10000000],
    ["10000000000", 1000000000000],
  ])("reads %j as %i paise", (input, minor) => {
    expect(parseAmount(input)).toEqual({ ok: true, minor });
  });

  it.each(["", "abc", "-5", "+5", "1e3", "1.234", "1.2.3", "1,5", "12,34", ".5", "0", "0.00", "10000000000.01"])(
    "rejects %j",
    (input) => {
      expect(parseAmount(input).ok).toBe(false);
    },
  );

  it("respects the currency's decimal places", () => {
    expect(parseAmount("500", "JPY")).toEqual({ ok: true, minor: 500 });
    expect(parseAmount("500.5", "JPY").ok).toBe(false);
    expect(parseAmount("1.234", "KWD")).toEqual({ ok: true, minor: 1234 });
  });
});

describe("formatting", () => {
  it("builds exact decimal strings", () => {
    expect(toDecimalString(-5)).toBe("-0.05");
    expect(toDecimalString(0)).toBe("0.00");
    expect(toDecimalString(100)).toBe("1.00");
    expect(toDecimalString(500, "JPY")).toBe("500");
  });

  it("formats with Indian grouping", () => {
    expect(formatMoney(12345678)).toBe("₹1,23,456.78");
    expect(formatMoney(-50)).toBe("-₹0.50");
  });

  it("refuses fractions of a minor unit", () => {
    expect(() => toDecimalString(1.5)).toThrow(RangeError);
  });
});
