import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { inviteKeySchema } from "@/features/join/schema";
import { correctionSchema } from "@/features/members/schema";
import { newTripSchema } from "@/features/trips/schema";
import { toLocalInput } from "@/lib/datetime";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { updateSession } from "@/lib/supabase/proxy";

const TOKEN = "0123456789abcdef0123456789abcdef";
const ID = "2f1c7a52-9c3e-4a8e-9a55-0b7f3f2d1c4a";

describe("invitation links through login", () => {
  it.each([`/join/${TOKEN}`, "/join/ABCDEFGH23"])("returns to %s after signing in", async (path) => {
    // Without Supabase variables the proxy treats every visitor as signed out.
    const response = await updateSession(new NextRequest(`https://app.test${path}`));
    const login = new URL(response.headers.get("location")!);
    expect(login.pathname).toBe("/auth/login");
    expect(safeRedirectPath(login.searchParams.get("next"))).toBe(path);
    expect(inviteKeySchema.safeParse(path.split("/")[2]).success).toBe(true);
  });
});

describe("new trip form", () => {
  const trip = {
    name: " Goa ",
    origin: "Mumbai",
    destination: "Panaji",
    startDate: "2026-12-10",
    endDate: "2026-12-12",
    currency: "INR",
    timeZone: "Asia/Kolkata",
  };

  it("accepts a good trip and trims it", () => {
    expect(newTripSchema.parse(trip).name).toBe("Goa");
  });

  it.each([
    { name: "  " },
    { endDate: "2026-12-09" },
    { startDate: "2026-02-30" },
    { currency: "XXX" },
    { timeZone: "Mars/Base" },
  ])("rejects %o", (change) => {
    expect(newTripSchema.safeParse({ ...trip, ...change }).success).toBe(false);
  });
});

describe("time correction form", () => {
  const input = {
    tripId: ID,
    memberId: ID,
    version: "2",
    joined: "2026-12-01T09:00",
    left: "",
    reason: "Typo",
  };

  it("treats an empty departure as still on the trip", () => {
    expect(correctionSchema.parse(input)).toMatchObject({ version: 2, left: undefined });
  });

  it("needs a reason and well-formed times", () => {
    expect(correctionSchema.safeParse({ ...input, reason: " " }).success).toBe(false);
    expect(correctionSchema.safeParse({ ...input, joined: "yesterday" }).success).toBe(false);
  });

  it("shows stored instants as trip wall-clock time", () => {
    expect(toLocalInput("2026-12-01T18:30:00Z", "Asia/Kolkata")).toBe("2026-12-02T00:00");
  });
});
