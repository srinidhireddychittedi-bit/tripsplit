import { geoDistance } from "d3-geo";

export type LonLat = [number, number];

const RADIANS = Math.PI / 180;

/** The middle of a set of places, correct across the date line. */
export function routeCenter(points: LonLat[]): LonLat {
  let x = 0;
  let y = 0;
  let z = 0;
  for (const [lon, lat] of points) {
    x += Math.cos(lat * RADIANS) * Math.cos(lon * RADIANS);
    y += Math.cos(lat * RADIANS) * Math.sin(lon * RADIANS);
    z += Math.sin(lat * RADIANS);
  }
  return [Math.atan2(y, x) / RADIANS, Math.atan2(z, Math.hypot(x, y)) / RADIANS];
}

/**
 * How far to zoom past the whole-globe view so the route fills most of the
 * frame. One place keeps its surroundings; a world tour stays a globe.
 */
export function routeZoom(points: LonLat[], center: LonLat): number {
  const reach = Math.max(0, ...points.map((p) => geoDistance(center, p)));
  if (reach === 0) return 3;
  if (reach >= Math.PI / 3) return 1;
  return Math.min(11, Math.max(1, 0.72 / Math.sin(reach)));
}
