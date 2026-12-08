import { routeCenter, type LonLat } from "./geometry";

export const SKETCH = { width: 360, height: 260, margin: 48 };

export type SketchPin = {
  /** Where the place is. */
  x: number;
  y: number;
  /** Where its numbered marker sits, leaning away from close neighbours. */
  headX: number;
  headY: number;
  label: { x: number; y: number; width: number; text: string } | null;
};

/**
 * Where a marker may sit relative to its place: just above first, then around
 * it, then further out on a longer stem, so close places never stack up.
 */
const LEANS = [
  [0, -18], [-18, -9], [18, -9], [-18, 12], [18, 12], [0, 20],
  ...[34, 50].flatMap((r) =>
    Array.from({ length: 12 }, (_, k) => {
      const a = ((k * 30 - 90) * Math.PI) / 180;
      return [Math.round(r * Math.cos(a)), Math.round(r * Math.sin(a))];
    }),
  ),
];

type Box = [number, number, number, number];
const overlaps = ([ax, ay, aw, ah]: Box, [bx, by, bw, bh]: Box) =>
  ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;

/**
 * Positions for a flat drawing of the route. Distances east and north keep
 * their true proportion around the middle of the trip.
 */
export function sketchLayout(stops: { name: string; lat: number; lon: number }[]): SketchPin[] {
  const [midLon, midLat] = routeCenter(stops.map((s): LonLat => [s.lon, s.lat]));
  const squeeze = Math.cos((midLat * Math.PI) / 180);
  const flat = stops.map((s) => ({
    x: ((((s.lon - midLon + 540) % 360) - 180) * squeeze),
    y: -s.lat,
  }));
  const xs = flat.map((p) => p.x);
  const ys = flat.map((p) => p.y);
  const { width, height, margin } = SKETCH;
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  const scale = Math.min(
    spanX ? (width - 2 * margin) / spanX : Infinity,
    spanY ? (height - 2 * margin) / spanY : Infinity,
  );
  const fit = Number.isFinite(scale) ? scale : 0;
  const places = flat.map((p) => ({
    x: width / 2 + (p.x - (Math.min(...xs) + spanX / 2)) * fit,
    y: height / 2 + (p.y - (Math.min(...ys) + spanY / 2)) * fit,
  }));

  const taken: Box[] = [];
  const pins = places.map(({ x, y }) => {
    const [headX, headY] =
      LEANS.map(([dx, dy]) => [x + dx, y + dy]).find(
        ([hx, hy]) =>
          hx > 10 &&
          hx < SKETCH.width - 10 &&
          hy > 10 &&
          hy < SKETCH.height - 10 &&
          !taken.some((box) => overlaps([hx - 10, hy - 10, 20, 20], box)),
      ) ?? [x, y - 18];
    taken.push([headX - 10, headY - 10, 20, 20]);
    return { x, y, headX, headY, label: null as SketchPin["label"] };
  });

  // The two ends are named first, so they are never the ones left out.
  const order = pins.map((_, i) => i);
  if (order.length > 2) order.splice(1, 0, order.pop()!);
  for (const i of order) {
    const { headX, headY } = pins[i];
    const name = stops[i].name;
    const text = name.length > 18 ? `${name.slice(0, 17)}…` : name;
    const w = text.length * 6.4 + 14;
    const spot = [
      [headX - w / 2, headY - 30],
      [headX + 13, headY - 9],
      [headX - w - 13, headY - 9],
      [headX - w / 2, headY + 22],
      [headX - w / 2, headY - 50],
      [headX - w / 2, headY + 42],
      [headX + 13, headY - 29],
      [headX + 13, headY + 11],
      [headX - w - 13, headY - 29],
      [headX - w - 13, headY + 11],
    ].find(
      ([bx, by]) =>
        bx > 2 &&
        bx + w < width - 2 &&
        by > 2 &&
        by + 18 < height - 2 &&
        !taken.some((box) => overlaps([bx, by, w, 18], box)),
    );
    if (!spot) continue;
    taken.push([spot[0], spot[1], w, 18]);
    pins[i].label = { x: spot[0], y: spot[1], width: w, text };
  }
  return pins;
}
