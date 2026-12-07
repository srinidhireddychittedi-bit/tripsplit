import { describe, expect, it } from "vitest";
import { addStopSchema, segmentSchema } from "@/features/route/schema";

const form = {
  tripId: crypto.randomUUID(),
  routeVersion: "1",
  position: "1",
  name: " Pune ",
  arrival: "",
  departure: "",
  stayHours: "",
  notes: "",
};

describe("route forms", () => {
  it("leaves empty optional fields out and stores the stay in minutes", () => {
    expect(addStopSchema.parse(form)).toMatchObject({
      name: "Pune",
      position: 1,
      arrival: undefined,
      stayHours: undefined,
    });
    expect(addStopSchema.parse({ ...form, stayHours: "1.5" }).stayHours).toBe(90);
    expect(addStopSchema.parse({ ...form, stayHours: "0" }).stayHours).toBe(0);
  });

  it("refuses a blank place and a departure before arrival", () => {
    expect(addStopSchema.safeParse({ ...form, name: "  " }).success).toBe(false);
    const times = { arrival: "2026-12-11T10:00", departure: "2026-12-11T09:00" };
    expect(addStopSchema.safeParse({ ...form, ...times }).success).toBe(false);
  });

  it("accepts a known travel mode or none", () => {
    const leg = { ...form, segmentId: crypto.randomUUID() };
    expect(segmentSchema.parse({ ...leg, mode: "" }).mode).toBeUndefined();
    expect(segmentSchema.parse({ ...leg, mode: "train" }).mode).toBe("train");
    expect(segmentSchema.safeParse({ ...leg, mode: "boat" }).success).toBe(false);
  });
});
