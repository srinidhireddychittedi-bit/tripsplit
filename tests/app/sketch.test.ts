import { describe, expect, it } from "vitest";
import { SKETCH, sketchLayout } from "@/features/map/sketch-layout";

const stop = (name: string, lat: number, lon: number) => ({ name, lat, lon });

describe("drawn route layout", () => {
  const pins = sketchLayout([
    stop("Delhi", 28.63, 77.22),
    stop("Jaipur", 26.92, 75.82),
    stop("Ajmer", 26.47, 74.64),
    stop("Pushkar", 26.49, 74.56),
    stop("Udaipur", 24.58, 73.69),
  ]);

  it("keeps north up, west left and everything inside the frame", () => {
    expect(pins[0].y).toBeLessThan(pins[4].y);
    expect(pins[4].x).toBeLessThan(pins[0].x);
    for (const { x, y } of pins) {
      expect(x >= 0 && x <= SKETCH.width && y >= 0 && y <= SKETCH.height).toBe(true);
    }
  });

  it("keeps markers of neighbouring towns apart and names the ends", () => {
    expect(Math.hypot(pins[2].headX - pins[3].headX, pins[2].headY - pins[3].headY)).toBeGreaterThan(15);
    expect(pins[0].label?.text).toBe("Delhi");
    expect(pins[4].label?.text).toBe("Udaipur");
  });

  it("copes with one place and with a route across the date line", () => {
    expect(sketchLayout([stop("Goa", 15.3, 74)])[0]).toMatchObject({ x: 180, y: 130 });
    const [a, b] = sketchLayout([stop("Fiji", -17, 178), stop("Samoa", -14, -172)]);
    expect(a.x).toBeLessThan(b.x);
  });
});
