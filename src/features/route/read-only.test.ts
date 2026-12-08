import { describe, expect, it } from "vitest";
import { routeReadOnlyReason } from "./read-only";

const member = { role: "member", left_at: null };

describe("routeReadOnlyReason", () => {
  it("is undefined for a travelling member of an open trip", () => {
    expect(routeReadOnlyReason("active", member)).toBeUndefined();
  });

  it("explains a closed trip, and tells admins how to reopen it", () => {
    expect(routeReadOnlyReason("closed", member)).not.toMatch(/Reopen/);
    expect(routeReadOnlyReason("closed", { ...member, role: "admin" })).toMatch(/Reopen/);
  });

  it("explains a recorded departure", () => {
    const left = { ...member, left_at: "2026-12-05T10:00:00Z" };
    expect(routeReadOnlyReason("active", left)).toMatch(/departure is recorded/);
  });
});
