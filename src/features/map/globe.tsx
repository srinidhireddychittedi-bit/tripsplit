"use client";

import { geoDistance, geoGraticule, geoInterpolate, geoOrthographic, geoPath } from "d3-geo";
import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { routeCenter, routeZoom, type LonLat } from "./geometry";

export type GlobeStop = { name: string; lat: number; lon: number };

const SPIN_MS = 1700;
const ZOOM_MS = 1300;
const LEG_MS = 700;
const GLOW_MS = 7000;

const ease = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};

type Box = [x: number, y: number, width: number, height: number];

const overlaps = ([ax, ay, aw, ah]: Box, [bx, by, bw, bh]: Box) =>
  ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;

type Land = GeoJSON.FeatureCollection | GeoJSON.Feature;

async function loadLand(detailed: boolean): Promise<Land> {
  const data = detailed
    ? await import("world-atlas/land-50m.json")
    : await import("world-atlas/land-110m.json");
  const topology = data.default as unknown as Topology<{ land: GeometryCollection }>;
  return feature(topology, topology.objects.land);
}

/**
 * A small globe that turns to the trip, closes in and draws the route one stop
 * at a time. Shows land only, never borders. With reduced motion it is drawn
 * once, already finished.
 */
export function Globe({ stops }: { stops: GlobeStop[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [run, setRun] = useState(0);
  const key = stops.map((s) => `${s.name}:${s.lat},${s.lon}`).join("|");

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const points = stops.map((s): LonLat => [s.lon, s.lat]);
    const center: LonLat = points.length ? routeCenter(points) : [78, 22];
    const zoom = points.length ? routeZoom(points, center) : 1;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const legsStart = SPIN_MS + ZOOM_MS;
    const end = legsStart + Math.max(0, points.length - 1) * LEG_MS + 400;

    const projection = geoOrthographic().clipAngle(90).precision(0.4);
    const path = geoPath(projection, ctx);
    const graticule = geoGraticule().step([15, 15])();
    const fineGraticule = geoGraticule().step([2, 2])();
    let land: Land | null = null;
    let size = 0;
    let frame = 0;
    let started: number | null = null;
    let drag = 0;
    let dragFrom: number | null = null;
    let cancelled = false;

    const screen = (p: LonLat, view: LonLat) =>
      geoDistance(p, view) < Math.PI / 2 ? projection(p) : null;

    /** The points of one leg on screen: a gentle arc, or a great circle if far. */
    const legPoints = (a: LonLat, b: LonLat, view: LonLat): [number, number][] => {
      if (geoDistance(a, b) > 0.35) {
        const along = geoInterpolate(a, b);
        return Array.from({ length: 41 }, (_, i) => screen(along(i / 40), view)).filter(
          (p): p is [number, number] => p !== null,
        );
      }
      const from = screen(a, view);
      const to = screen(b, view);
      if (!from || !to) return [];
      const cx = (from[0] + to[0]) / 2 + (to[1] - from[1]) * 0.22;
      const cy = (from[1] + to[1]) / 2 - (to[0] - from[0]) * 0.22;
      return Array.from({ length: 25 }, (_, i) => {
        const t = i / 24;
        const u = 1 - t;
        return [
          u * u * from[0] + 2 * u * t * cx + t * t * to[0],
          u * u * from[1] + 2 * u * t * cy + t * t * to[1],
        ];
      });
    };

    const isInner = (i: number) => i > 0 && i < points.length - 1;

    const line = (pts: [number, number][]) => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    };

    const draw = (t: number) => {
      const spin = ease(t / SPIN_MS);
      const close = ease((t - SPIN_MS) / ZOOM_MS);
      const view: LonLat = [center[0] - 140 * (1 - spin) + drag, center[1] * spin];
      const radius = size * 0.42 * (0.6 + 0.4 * ease(t / 700));
      const scale = radius * (1 + (zoom - 1) * close);
      projection
        .translate([size / 2, size / 2])
        .scale(scale)
        .rotate([-view[0], -view[1]])
        .clipExtent([
          [0, 0],
          [size, size],
        ]);

      ctx.clearRect(0, 0, size, size);
      ctx.save();
      // Keep a round window even when zoomed past the globe's edge.
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, Math.min(scale, size * 0.48), 0, 2 * Math.PI);
      ctx.clip();

      const ocean = ctx.createRadialGradient(size * 0.38, size * 0.32, 0, size / 2, size / 2, size * 0.55);
      ocean.addColorStop(0, "#eef8fd");
      ocean.addColorStop(1, "#b9d8ec");
      ctx.fillStyle = ocean;
      ctx.fillRect(0, 0, size, size);

      if (land) {
        ctx.beginPath();
        path(land);
        ctx.fillStyle = "#d3e3c1";
        ctx.fill();
        ctx.strokeStyle = "#a7c493";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.beginPath();
      path(zoom > 5 && close > 0.6 ? fineGraticule : graticule);
      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // The route, glowing, one leg after another.
      ctx.lineCap = "round";
      for (let i = 1; i < points.length; i++) {
        const progress = ease((t - legsStart - (i - 1) * LEG_MS) / LEG_MS);
        if (progress === 0) break;
        const all = legPoints(points[i - 1], points[i], view);
        const part = all.slice(0, Math.max(2, Math.ceil(all.length * progress)));
        ctx.shadowColor = "rgba(255,150,105,0.95)";
        ctx.shadowBlur = 14;
        ctx.strokeStyle = "rgba(255,190,160,0.75)";
        ctx.lineWidth = 6;
        line(part);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#c9603f";
        ctx.lineWidth = 2.4;
        ctx.setLineDash([2, 7]);
        line(part);
        ctx.setLineDash([]);
      }

      // A spark travelling along the finished route.
      if (!still && t > end && t < end + GLOW_MS && points.length > 1) {
        const at = (((t - end) % 3500) / 3500) * (points.length - 1);
        const leg = legPoints(points[Math.floor(at)], points[Math.floor(at) + 1], view);
        const p = leg[Math.floor((at % 1) * (leg.length - 1))];
        if (p) {
          ctx.shadowColor = "#ffb48f";
          ctx.shadowBlur = 18;
          ctx.fillStyle = "#fff6ec";
          ctx.beginPath();
          ctx.arc(p[0], p[1], 4.5, 0, 2 * Math.PI);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      // Pins first, then names that cover neither a pin nor each other.
      // Ends light up first; stops arrive with their leg.
      const taken: Box[] = [];
      const shown: { i: number; x: number; y: number; pop: number }[] = [];
      ctx.font = "600 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      points.forEach((point, i) => {
        const isEnd = i === 0 || i === points.length - 1;
        const appear = isEnd ? SPIN_MS : legsStart + i * LEG_MS - 200;
        const pop = ease((t - appear) / 350);
        const p = screen(point, view);
        if (!p || pop === 0) return;
        const [x, y] = p;
        ctx.shadowColor = "rgba(255,140,95,0.9)";
        ctx.shadowBlur = isEnd ? 18 : 10;
        ctx.fillStyle = "#c9603f";
        ctx.beginPath();
        ctx.arc(x, y, 9 * pop, 0, 2 * Math.PI);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#fff";
        ctx.fillText(String(i + 1), x, y + 0.5);
        taken.push([x - 9, y - 9, 18, 18]);
        shown.push({ i, x, y, pop });
      });

      // The two ends get their names first.
      shown.sort((a, b) => Number(isInner(a.i)) - Number(isInner(b.i)));
      for (const { i, x, y, pop } of shown) {
        if (pop < 1) continue;
        const name = stops[i].name;
        const label = name.length > 18 ? `${name.slice(0, 17)}…` : name;
        const width = ctx.measureText(label).width + 16;
        const spots: Box[] = [
          [x - width / 2, y - 32, width, 20],
          [x - width / 2, y + 12, width, 20],
          [x + 13, y - 10, width, 20],
          [x - width - 13, y - 10, width, 20],
          [x - width / 2, y - 54, width, 20],
          [x - width / 2, y + 34, width, 20],
        ];
        const box = spots.find(
          (spot) =>
            spot[0] > 0 &&
            spot[0] + spot[2] < size &&
            spot[1] > 0 &&
            spot[1] + spot[3] < size &&
            !taken.some((other) => overlaps(spot, other)),
        );
        if (!box) continue;
        taken.push(box);
        ctx.fillStyle = "rgba(255,252,246,0.92)";
        ctx.beginPath();
        ctx.roundRect(...box, 10);
        ctx.fill();
        ctx.fillStyle = "#2f4a42";
        ctx.fillText(label, box[0] + box[2] / 2, box[1] + 10.5);
      }
      ctx.restore();
    };

    const elapsed = (now: number) => (still ? end + GLOW_MS : now - (started ?? now));
    const tick = (now: number) => {
      started ??= now;
      const t = elapsed(now);
      draw(t);
      if (!still && t < end + GLOW_MS) frame = requestAnimationFrame(tick);
    };
    const redraw = () => draw(started === null && !still ? 0 : elapsed(performance.now()));

    const resize = () => {
      size = canvas.clientWidth;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = canvas.height = Math.round(size * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      redraw();
    };

    const down = (event: PointerEvent) => {
      dragFrom = event.clientX;
      canvas.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (dragFrom === null) return;
      // Slower when zoomed in, so the route does not fly out of view.
      drag -= ((event.clientX - dragFrom) / (size * zoom)) * 130;
      dragFrom = event.clientX;
      redraw();
    };
    const up = () => (dragFrom = null);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    loadLand(zoom > 3)
      .catch(() => null)
      .then((loaded) => {
        if (cancelled) return;
        land = loaded;
        if (still) redraw();
        else frame = requestAnimationFrame(tick);
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
    };
    // `key` stands for the stops, which are a new array on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, run]);

  return (
    <div className="relative mx-auto w-full max-w-sm">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={
          stops.length ? `Map of the route: ${stops.map((s) => s.name).join(", then ")}` : "A globe"
        }
        className="aspect-square w-full cursor-grab touch-pan-y active:cursor-grabbing"
      />
      {stops.length > 0 && (
        <button
          type="button"
          onClick={() => setRun(run + 1)}
          className="absolute bottom-1 right-1 flex items-center gap-1 rounded-full border bg-card/90 px-3 py-1 text-xs text-primary shadow-soft"
        >
          <RotateCcw className="size-3" aria-hidden /> Replay
        </button>
      )}
    </div>
  );
}
