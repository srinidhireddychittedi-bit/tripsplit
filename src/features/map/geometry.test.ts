import { describe, expect, it } from "vitest";
import { routeCenter, routeZoom, seeded, type LonLat } from "./geometry";

// Real places, [longitude, latitude].
const DELHI: LonLat = [77.209, 28.6139];
const UDAIPUR: LonLat = [73.7125, 24.5854];
const JAIPUR: LonLat = [75.7873, 26.9124];
const LONDON: LonLat = [-0.1276, 51.5072];
const SUVA: LonLat = [178.4419, -18.1416];
const APIA: LonLat = [-171.7514, -13.8333];

describe("routeCenter", () => {
  it("is the place itself for one place", () => {
    const [lon, lat] = routeCenter([DELHI]);
    expect(lon).toBeCloseTo(DELHI[0], 6);
    expect(lat).toBeCloseTo(DELHI[1], 6);
  });

  it("lies between two nearby places", () => {
    const [lon, lat] = routeCenter([DELHI, UDAIPUR]);
    expect(lon).toBeGreaterThan(UDAIPUR[0]);
    expect(lon).toBeLessThan(DELHI[0]);
    expect(lat).toBeGreaterThan(UDAIPUR[1]);
    expect(lat).toBeLessThan(DELHI[1]);
  });

  it("stays near the date line instead of jumping to the far side of the world", () => {
    const [lon] = routeCenter([SUVA, APIA]);
    expect(Math.abs(lon)).toBeGreaterThan(170);
  });
});

describe("routeZoom", () => {
  it("closes in on a short trip", () => {
    const points = [DELHI, JAIPUR, UDAIPUR];
    expect(routeZoom(points, routeCenter(points))).toBeGreaterThan(3);
  });

  it("keeps a trip across continents a globe, below the close-up threshold of 1.5", () => {
    const points = [DELHI, LONDON];
    expect(routeZoom(points, routeCenter(points))).toBeLessThan(1.5);
  });

  it("does not zoom at all for a world tour", () => {
    const points = [LONDON, DELHI, SUVA];
    expect(routeZoom(points, routeCenter(points))).toBe(1);
  });

  it("keeps some surroundings for a single place", () => {
    expect(routeZoom([DELHI], DELHI)).toBe(3);
  });

  it("never zooms past the limit, even for two places a street apart", () => {
    const points: LonLat[] = [DELHI, [DELHI[0] + 0.0001, DELHI[1]]];
    expect(routeZoom(points, routeCenter(points))).toBeLessThanOrEqual(11);
  });
});

describe("seeded", () => {
  it("repeats for the same text and differs for another", () => {
    const a = seeded("trip-1");
    const b = seeded("trip-1");
    const c = seeded("trip-2");
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect([c(), c(), c()]).not.toEqual(first);
    for (const n of first) {
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
    }
  });
});

describe("sketchLayout with close and far places", () => {
  it("gives every marker its own spot", async () => {
    const { sketchLayout } = await import("./sketch-layout");
    const stops = [
      { name: "Delhi", lat: 28.63, lon: 77.22 },
      { name: "Jaipur", lat: 26.92, lon: 75.82 },
      { name: "Ajmer", lat: 26.47, lon: 74.64 },
      { name: "Hyderabad", lat: 17.39, lon: 78.49 },
      { name: "Pushkar", lat: 26.49, lon: 74.56 },
      { name: "Udaipur", lat: 24.58, lon: 73.69 },
      { name: "London", lat: 51.51, lon: -0.13 },
    ];
    const pins = sketchLayout(stops);
    expect(pins).toHaveLength(7);
    for (let i = 0; i < pins.length; i++) {
      for (let j = i + 1; j < pins.length; j++) {
        const gap = Math.hypot(pins[i].headX - pins[j].headX, pins[i].headY - pins[j].headY);
        expect(gap).toBeGreaterThanOrEqual(20);
      }
    }
  });
});
