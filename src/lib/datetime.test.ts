import { describe, expect, it } from "vitest";
import { formatDate, fromLocalInput, toLocalInput } from "./datetime";

describe("datetime-local values in a trip's time zone", () => {
  it("shows an instant as wall-clock time in the zone", () => {
    expect(toLocalInput("2026-12-10T04:30:00.000Z", "Asia/Kolkata")).toBe("2026-12-10T10:00");
    expect(toLocalInput("2026-12-10T04:30:00.000Z", "UTC")).toBe("2026-12-10T04:30");
  });

  it("reads wall-clock time in the zone back as the same instant", () => {
    expect(fromLocalInput("2026-12-10T10:00", "Asia/Kolkata")).toBe("2026-12-10T04:30:00.000Z");
    expect(fromLocalInput("2026-12-31T23:59", "Asia/Kolkata")).toBe("2026-12-31T18:29:00.000Z");
  });

  it("round-trips on both sides of a daylight-saving change", () => {
    for (const local of ["2026-03-07T12:00", "2026-03-09T12:00", "2026-11-02T08:00"]) {
      const instant = fromLocalInput(local, "America/New_York");
      expect(toLocalInput(instant, "America/New_York")).toBe(local);
    }
    // 12:00 in New York is 17:00 UTC in winter and 16:00 UTC in summer.
    expect(fromLocalInput("2026-03-07T12:00", "America/New_York")).toBe("2026-03-07T17:00:00.000Z");
    expect(fromLocalInput("2026-03-09T12:00", "America/New_York")).toBe("2026-03-09T16:00:00.000Z");
  });
});

describe("formatDate", () => {
  it("shows a calendar date without shifting it by the viewer's zone", () => {
    expect(formatDate("2026-12-10")).toMatch(/10 Dec 2026/);
    expect(formatDate("2026-01-01")).toMatch(/1 Jan 2026/);
  });
});
