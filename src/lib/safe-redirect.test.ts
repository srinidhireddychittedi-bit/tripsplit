import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "./safe-redirect";

describe("safeRedirectPath", () => {
  it.each([
    ["/trips", "/trips"],
    ["/trips/abc/balances?tab=all#top", "/trips/abc/balances?tab=all#top"],
    ["/join/0123456789abcdef0123456789abcdef", "/join/0123456789abcdef0123456789abcdef"],
  ])("keeps the same-site path %j", (input, expected) => {
    expect(safeRedirectPath(input)).toBe(expected);
  });

  it.each([
    null,
    "",
    "trips",
    "https://evil.example/",
    "//evil.example/path",
    "/\\evil.example",
    "/\t/evil.example",
    "javascript:alert(1)",
  ])("sends %j home instead of off-site", (input) => {
    expect(safeRedirectPath(input)).toBe("/");
  });
});
