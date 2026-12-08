import { describe, expect, it } from "vitest";
import { authErrorMessage } from "./errors";
import { isRecoveryAmr } from "./recovery";
import { forgotPasswordSchema, newPasswordSchema } from "./schema";

describe("forgot password form", () => {
  it("accepts an email and rejects anything else", () => {
    expect(forgotPasswordSchema.safeParse({ email: "a@b.co" }).success).toBe(true);
    const bad = forgotPasswordSchema.safeParse({ email: "not-an-email" });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues[0].message).toBe("Enter a valid email address.");
  });
});

describe("new password form", () => {
  const parse = (password: string, confirm: string) =>
    newPasswordSchema.safeParse({ password, confirm });

  it("accepts matching passwords of 8–72 characters", () => {
    expect(parse("longenough", "longenough").success).toBe(true);
  });
  it("rejects short and over-long passwords", () => {
    expect(parse("short", "short").error?.issues[0].message).toBe("Use at least 8 characters.");
    const long = "x".repeat(73);
    expect(parse(long, long).error?.issues[0].message).toBe("Use at most 72 characters.");
  });
  it("rejects a confirmation that does not match", () => {
    const r = parse("longenough", "longenougH");
    expect(r.error?.issues[0].message).toBe("The two passwords do not match.");
    expect(r.error?.issues[0].path).toEqual(["confirm"]);
  });
});

describe("recovery session", () => {
  const now = 1_800_000_000;
  it("accepts a session opened from a reset link within the hour", () => {
    expect(isRecoveryAmr([{ method: "recovery", timestamp: now - 60 }], now)).toBe(true);
    expect(isRecoveryAmr([{ method: "otp", timestamp: now - 3599 }], now)).toBe(true);
  });
  it("refuses ordinary password sessions and stale links", () => {
    expect(isRecoveryAmr([{ method: "password", timestamp: now }], now)).toBe(false);
    expect(isRecoveryAmr([{ method: "recovery", timestamp: now - 3600 }], now)).toBe(false);
    expect(isRecoveryAmr(undefined, now)).toBe(false);
  });
});

describe("reset errors", () => {
  it("explains reusing the current password", () => {
    expect(authErrorMessage({ code: "same_password" })).toMatch(/different/);
  });
});
