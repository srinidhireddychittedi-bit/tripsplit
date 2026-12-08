"use client";

import {
  geoDistance,
  geoGraticule,
  geoInterpolate,
  geoOrthographic,
  geoPath,
} from "d3-geo";
import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { routeCenter, routeZoom, seeded, type LonLat } from "./geometry";
import { currentArt, NIGHT } from "./art-theme";
import {
  drawCompass,
  drawScenery,
  drawVehicle,
  type SceneryKind,
} from "./scenery";

export type GlobeStop = {
  name: string;
  lat: number;
  lon: number;
  /** How the group leaves this stop, when chosen. */
  mode?: string | null;
  /** Its number in the itinerary, which differs when stops between are not on the map. */
  order?: number;
};

const SPIN_MS = 1700;
const ZOOM_MS = 1300;
const LEG_MS = 700;
const TOUR_MS = 10000;
/** About 30 frames a second is smooth enough here and halves the work. */
const FRAME_MS = 31;
const RIDE_MS = 2600;

const ease = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};

type Box = [x: number, y: number, width: number, height: number];

const overlaps = ([ax, ay, aw, ah]: Box, [bx, by, bw, bh]: Box) =>
  ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;

/** Where a pin's head may sit relative to its place, in order of preference. */
// Close stops lean apart, then further out on a longer stem, never stacking.
const PIN_LEANS = [
  [0, -20],
  [-19, -11],
  [19, -11],
  [-19, 12],
  [19, 12],
  [0, 21],
  ...[36, 52].flatMap((r) =>
    Array.from({ length: 12 }, (_, k) => {
      const a = ((k * 30 - 90) * Math.PI) / 180;
      return [Math.round(r * Math.cos(a)), Math.round(r * Math.sin(a))];
    }),
  ),
];

type Land = GeoJSON.FeatureCollection | GeoJSON.Feature;

async function loadLand(detailed: boolean): Promise<Land> {
  const data = detailed
    ? await import("world-atlas/land-50m.json")
    : await import("world-atlas/land-110m.json");
  const topology = data.default as unknown as Topology<{
    land: GeometryCollection;
  }>;
  return feature(topology, topology.objects.land);
}

/**
 * A small globe that turns to the trip, closes in to an illustrated map and
 * draws the route one stop at a time. Shows land only, never borders. With
 * reduced motion it is drawn once, already finished.
 */
export function Globe({ stops }: { stops: GlobeStop[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [run, setRun] = useState(0);
  const key = stops
    .map((s) => `${s.name}:${s.lat},${s.lon}:${s.mode ?? ""}`)
    .join("|");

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

    // A short trip settles into a storybook map; a world tour stays a globe.
    const illustrated = zoom > 1.5;
    let scenery: { kind: SceneryKind; at: LonLat; size: number }[] = [];
    // The finished map is painted once and then only copied.
    const base = document.createElement("canvas");
    let baseKey = "";
    let coarse: Land | null = null;

    const projection = geoOrthographic().clipAngle(90).precision(0.4);
    const path = geoPath(projection, ctx);
    const graticule = geoGraticule().step([15, 15])();
    let land: Land | null = null;
    let size = 0;
    let frame = 0;
    let started: number | null = null;
    let drag = 0;
    let dragFrom: number | null = null;
    let cancelled = false;
    let art = currentArt();

    const screen = (p: LonLat, view: LonLat) =>
      geoDistance(p, view) < Math.PI / 2 ? projection(p) : null;

    /** The points of one leg on screen: a gentle arc, or a great circle if far. */
    const legPoints = (
      a: LonLat,
      b: LonLat,
      view: LonLat,
    ): [number, number][] => {
      if (geoDistance(a, b) > 0.35) {
        const along = geoInterpolate(a, b);
        return Array.from({ length: 41 }, (_, i) =>
          screen(along(i / 40), view),
        ).filter((p): p is [number, number] => p !== null);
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

    const compass = (): [number, number] => [size - 32, 40];

    const plant = () => {
      scenery = [];
      if (!illustrated || !land || !size) return;
      projection
        .translate([size / 2, size / 2])
        .scale(size * 0.42 * zoom)
        .rotate([-center[0], -center[1]]);
      const busy = points.flatMap((point, i) => {
        const pin = screen(point, center);
        return [
          ...(pin ? [pin] : []),
          ...(i ? legPoints(points[i - 1], point, center) : []),
        ];
      });
      busy.push(compass(), [size - 45, size - 18]);

      const outline = new Path2D(geoPath(projection)(land) ?? "");
      const onLand = (x: number, y: number) => {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const inside = ctx.isPointInPath(outline, x, y);
        ctx.restore();
        return inside;
      };
      const random = seeded(key);
      const cell = 46;
      for (let row = 0; row * cell < size; row++) {
        for (let column = 0; column * cell < size; column++) {
          const x = column * cell + 8 + random() * (cell - 16);
          const y = row * cell + 8 + random() * (cell - 16);
          const pick = random();
          const at = projection.invert?.([x, y]) as LonLat | undefined;
          if (!at || busy.some(([bx, by]) => Math.hypot(bx - x, by - y) < 30)) {
            continue;
          }
          const kinds: SceneryKind[] = onLand(x, y)
            ? [
                "meadow",
                "tree",
                "pine",
                "hill",
                "tree",
                "flower",
                "meadow",
                "pine",
              ]
            : ["wave", "wave", "wave", "boat", "wave"];
          if (pick > 0.85) continue;
          scenery.push({
            kind: kinds[Math.floor((pick / 0.85) * kinds.length)],
            at,
            size: 1 + random() * 0.4,
          });
        }
      }
      // Ground patches lie under everything else.
      scenery.sort(
        (a, b) => Number(b.kind === "meadow") - Number(a.kind === "meadow"),
      );
    };

    /** Sea, land, grid and scenery: everything that sits under the route. */
    const paintGround = (
      t: number,
      view: LonLat,
      open: number,
      shape: Land | null,
    ) => {
      const ocean = ctx.createRadialGradient(
        size * 0.38,
        size * 0.32,
        0,
        size / 2,
        size / 2,
        size * 0.55,
      );
      // Deep lagoon on the globe; a lighter sea on the close-up map.
      ocean.addColorStop(0, art.oceanCore);
      ocean.addColorStop(0.55, art.oceanMid);
      ocean.addColorStop(1, open > 0.5 ? art.oceanEdgeMap : art.oceanEdgeGlobe);
      ctx.fillStyle = ocean;
      ctx.fillRect(0, 0, size, size);

      if (shape) {
        ctx.beginPath();
        path(shape);
        // A pale shore around every coast.
        ctx.strokeStyle = art.shore;
        ctx.lineWidth = 7 * open;
        if (open > 0) ctx.stroke();
        ctx.fillStyle = open > 0.5 ? art.landMap : art.landGlobe;
        ctx.fill();
        ctx.strokeStyle = art.coast;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.beginPath();
      path(graticule);
      ctx.strokeStyle = `rgba(${art.grid},${art.gridAlpha * (1 - open)})`;
      ctx.lineWidth = 0.8;
      ctx.stroke();

      scenery.forEach(({ kind, at, size: scaleBy }, i) => {
        const p = screen(at, view);
        const grow = ease((t - SPIN_MS - ZOOM_MS * 0.6 - i * 14) / 450);
        if (p) drawScenery(ctx, kind, p[0], p[1], grow * scaleBy, art);
      });
    };

    const draw = (t: number) => {
      const spin = ease(t / SPIN_MS);
      const close = ease((t - SPIN_MS) / ZOOM_MS);
      const view: LonLat = [
        center[0] - 140 * (1 - spin) + drag,
        center[1] * spin,
      ];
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
      // A round window that opens into a rounded map as the view closes in.
      const open = illustrated ? close : 0;
      const round = Math.min(scale, size * 0.48);
      const half = round + (size / 2 - 2 - round) * open;
      const frameShape = () => {
        ctx.beginPath();
        ctx.roundRect(
          size / 2 - half,
          size / 2 - half,
          2 * half,
          2 * half,
          half * (1 - open) + 28 * open,
        );
      };
      // A golden atmosphere and a few twinkles around the globe, fading as the map opens.
      const globe = 1 - open;
      if (globe > 0) {
        const c = size / 2;
        const halo = ctx.createRadialGradient(
          c,
          c,
          round * 0.96,
          c,
          c,
          Math.min(c, round * 1.16),
        );
        halo.addColorStop(0, `rgba(${art.halo},${0.55 * globe})`);
        halo.addColorStop(0.45, `rgba(${art.haloOuter},${0.2 * globe})`);
        halo.addColorStop(1, `rgba(${art.haloOuter},0)`);
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 9; i++) {
          const angle = i * 2.4 + 0.6;
          const reach = round * (1.06 + 0.08 * ((i * 7) % 3));
          const glow = 0.5 + 0.5 * Math.sin(t / 380 + i * 1.7);
          const x = c + Math.cos(angle) * reach;
          const y = c + Math.sin(angle) * reach;
          if (x < 4 || y < 4 || x > size - 4 || y > size - 4) continue;
          ctx.fillStyle = `rgba(${art.twinkle},${(0.35 + 0.6 * glow) * globe})`;
          ctx.beginPath();
          ctx.arc(x, y, 1 + 1.3 * glow, 0, 2 * Math.PI);
          ctx.fill();
        }
      }
      frameShape();
      ctx.clip();

      // Once nothing under the route moves, paint it once and reuse it.
      const settled = t > legsStart + 1800;
      const cacheKey = `${size}:${drag}:${land ? 1 : 0}:${art === NIGHT ? 1 : 0}`;
      if (settled && baseKey === cacheKey) {
        ctx.drawImage(base, 0, 0, size, size);
      } else {
        paintGround(t, view, open, settled ? land : (coarse ?? land));
        if (settled) {
          base.width = canvas.width;
          base.height = canvas.height;
          base.getContext("2d")!.drawImage(canvas, 0, 0);
          baseKey = cacheKey;
        }
      }

      // Sunlight from the upper left and a deeper limb make it read as a sphere.
      if (globe > 0) {
        const c = size / 2;
        const light = ctx.createRadialGradient(
          c - round * 0.38,
          c - round * 0.42,
          0,
          c,
          c,
          round,
        );
        light.addColorStop(0, `rgba(${art.shine},${0.42 * globe})`);
        light.addColorStop(0.42, `rgba(${art.shine},0)`);
        light.addColorStop(0.78, `rgba(${art.shade},0)`);
        light.addColorStop(1, `rgba(${art.shade},${0.4 * globe})`);
        ctx.fillStyle = light;
        ctx.fillRect(0, 0, size, size);
      }

      // The route, glowing, one leg after another, with light running along it.
      ctx.lineCap = "round";
      for (let i = 1; i < points.length; i++) {
        const progress = ease((t - legsStart - (i - 1) * LEG_MS) / LEG_MS);
        if (progress === 0) break;
        const all = legPoints(points[i - 1], points[i], view);
        if (all.length < 2) continue;
        const part = all.slice(
          0,
          Math.max(2, Math.ceil(all.length * progress)),
        );
        const from = all[0];
        const to = all[all.length - 1];
        ctx.strokeStyle = art.routeGlow;
        ctx.lineWidth = 14;
        line(part);
        const warm = ctx.createLinearGradient(from[0], from[1], to[0], to[1]);
        warm.addColorStop(0, art.route[0]);
        warm.addColorStop(0.5, art.route[1]);
        warm.addColorStop(1, art.route[2]);
        ctx.strokeStyle = warm;
        ctx.lineWidth = 4.5;
        line(part);
        ctx.strokeStyle = art.spark;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([1, 8]);
        ctx.lineDashOffset = still ? 0 : -t / 45;
        line(part);
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
      }

      // The group on its way, in whatever each leg travels by.
      if (!still && t > end && points.length > 1) {
        const ride =
          Math.min((t - end) / RIDE_MS, TOUR_MS / RIDE_MS) %
          (points.length - 1);
        const leg = Math.floor(ride);
        const way = legPoints(points[leg], points[leg + 1], view);
        const p = way[Math.round(ease(ride - leg) * (way.length - 1))];
        if (p) drawVehicle(ctx, stops[leg].mode, p[0], p[1], art);
      }

      // Pins first, then names that cover neither a pin nor each other.
      // Ends light up first; stops arrive with their leg.
      const taken: Box[] = [];
      if (open === 1) {
        const [cx, cy] = compass();
        taken.push([cx - 18, cy - 30, 36, 48]);
      }
      const shown: { i: number; x: number; y: number; pop: number }[] = [];
      ctx.font = "700 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      points.forEach((point, i) => {
        const isEnd = i === 0 || i === points.length - 1;
        const appear = isEnd ? SPIN_MS : legsStart + i * LEG_MS - 200;
        const pop = ease((t - appear) / 350);
        const p = screen(point, view);
        if (!p || pop === 0) return;
        const [tipX, tipY] = p;
        // Stops close together lean apart, each still pointing at its place.
        const [x, y] = PIN_LEANS.map(([dx, dy]): [number, number] => [
          tipX + dx,
          tipY + dy,
        ]).find(
          ([hx, hy]) => !shown.some((o) => Math.hypot(o.x - hx, o.y - hy) < 20),
        ) ?? [tipX, tipY - 20];
        if (isEnd && !still && pop === 1) {
          const wave = ((t - appear) % 1800) / 1800;
          ctx.strokeStyle = `rgba(${art.pulse},${0.55 * (1 - wave)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tipX, tipY, 4 + 20 * wave, 0, 2 * Math.PI);
          ctx.stroke();
        }
        const angle = Math.atan2(tipY - y, tipX - x);
        const r = 10 * pop;
        ctx.fillStyle = art.pinHalo;
        ctx.beginPath();
        ctx.arc(x, y, (isEnd ? 16 : 13) * pop, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = isEnd ? art.pinEnd : art.pin;
        ctx.beginPath();
        ctx.arc(x, y, r, angle + 0.75, angle - 0.75 + 2 * Math.PI);
        ctx.lineTo(x + (tipX - x) * pop, y + (tipY - y) * pop);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = art.pinFace;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.7, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = art.pinText;
        ctx.fillText(String(stops[i].order ?? i + 1), x, y + 0.5);
        taken.push([x - 10, y - 10, 20, 20]);
        shown.push({ i, x, y, pop });
      });
      ctx.font = "600 11px system-ui, sans-serif";

      // The two ends get their names first.
      shown.sort((a, b) => Number(isInner(a.i)) - Number(isInner(b.i)));
      for (const { i, x, y, pop } of shown) {
        if (pop < 1) continue;
        const name = stops[i].name;
        const label = name.length > 18 ? `${name.slice(0, 17)}…` : name;
        const width = ctx.measureText(label).width + 16;
        const spots: Box[] = [
          [x - width / 2, y - 32, width, 20],
          [x + 13, y - 10, width, 20],
          [x - width - 13, y - 10, width, 20],
          [x - width / 2, y + 22, width, 20],
          [x - width + 6, y - 32, width, 20],
          [x - 6, y - 32, width, 20],
          [x + 13, y - 30, width, 20],
          [x + 13, y + 10, width, 20],
          [x - width - 13, y - 30, width, 20],
          [x - width - 13, y + 10, width, 20],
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
        ctx.fillStyle = art.label;
        ctx.beginPath();
        ctx.roundRect(...box, 10);
        ctx.fill();
        ctx.fillStyle = art.labelText;
        ctx.fillText(label, box[0] + box[2] / 2, box[1] + 10.5);
      }

      if (open === 1) drawCompass(ctx, ...compass(), art);

      ctx.restore();
      if (globe > 0) {
        frameShape();
        ctx.strokeStyle = `rgba(${art.rim},${0.85 * globe})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      if (open > 0) {
        frameShape();
        ctx.strokeStyle = `rgba(${art.frame},${open})`;
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    };

    const elapsed = (now: number) =>
      still ? end + TOUR_MS : now - (started ?? now);
    let visible = true;
    let drawn = 0;
    const tick = (now: number) => {
      frame = 0;
      started ??= now;
      const t = elapsed(now);
      if (now - drawn >= FRAME_MS) {
        drawn = now;
        draw(t);
      }
      if (!still && visible && t < end + TOUR_MS) {
        frame = requestAnimationFrame(tick);
      }
    };
    const resume = () => {
      if (!still && visible && !frame && land) {
        frame = requestAnimationFrame(tick);
      }
    };
    const redraw = () =>
      draw(started === null && !still ? 0 : elapsed(performance.now()));

    const resize = () => {
      size = canvas.clientWidth;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = canvas.height = Math.round(size * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      plant();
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

    const onScreen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) resume();
      else if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    });
    onScreen.observe(canvas);

    // Follow the light or dark switch without restarting the animation.
    const theme = new MutationObserver(() => {
      art = currentArt();
      redraw();
    });
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    // The light outline moves; the detailed one is only for the finished map.
    Promise.all([loadLand(false), zoom > 3 ? loadLand(true) : null])
      .catch(() => [null, null])
      .then(([light, detailed]) => {
        if (cancelled) return;
        coarse = light;
        land = detailed ?? light;
        plant();
        if (still) redraw();
        else resume();
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      theme.disconnect();
      onScreen.disconnect();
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
          stops.length
            ? `Map of the route: ${stops.map((s) => s.name).join(", then ")}`
            : "A globe"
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
