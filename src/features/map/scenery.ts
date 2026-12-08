/**
 * Hand-drawn decorations for the close-up map. They are ornament only and say
 * nothing about what is really there; coastlines and places are the real data.
 */
export type SceneryKind = "meadow" | "pine" | "tree" | "hill" | "flower" | "wave" | "boat";

import type { Art } from "./art-theme";

type Ctx = CanvasRenderingContext2D;

const dot = (ctx: Ctx, x: number, y: number, r: number, fill: string) => {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
};

const triangle = (ctx: Ctx, points: number[], fill: string) => {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  ctx.lineTo(points[2], points[3]);
  ctx.lineTo(points[4], points[5]);
  ctx.closePath();
  ctx.fill();
};

const DRAW: Record<SceneryKind, (ctx: Ctx, c: Art) => void> = {
  meadow(ctx, c) {
    ctx.fillStyle = c.meadow;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 19, -0.3, 0, 2 * Math.PI);
    ctx.fill();
  },
  pine(ctx, c) {
    ctx.fillStyle = c.trunk;
    ctx.fillRect(-1.2, 3, 2.4, 6);
    triangle(ctx, [-7, 4, 0, -7, 7, 4], c.pine[0]);
    triangle(ctx, [-5.5, -2, 0, -11, 5.5, -2], c.pine[1]);
  },
  tree(ctx, c) {
    ctx.fillStyle = c.trunk;
    ctx.fillRect(-1.2, 2, 2.4, 7);
    dot(ctx, -3.5, 0, 4.5, c.tree[0]);
    dot(ctx, 3.5, 0, 4.5, c.tree[0]);
    dot(ctx, 0, -4, 5.5, c.tree[1]);
  },
  hill(ctx, c) {
    triangle(ctx, [-17, 8, -5, -9, 7, 8], c.hill[0]);
    triangle(ctx, [-3, 8, 8, -4, 19, 8], c.hill[1]);
    triangle(ctx, [-8.5, -4, -5, -9, -1.5, -4], c.snow);
  },
  flower(ctx, c) {
    for (const [x, y] of [[-6, 2], [5, -3], [3, 6]]) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 2 * Math.PI;
        dot(ctx, x + 2.2 * Math.cos(a), y + 2.2 * Math.sin(a), 1.6, c.petal);
      }
      dot(ctx, x, y, 1.4, c.flower);
    }
  },
  wave(ctx, c) {
    ctx.strokeStyle = c.wave;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.quadraticCurveTo(-4.5, -5, 0, 0);
    ctx.quadraticCurveTo(4.5, 5, 9, 0);
    ctx.stroke();
  },
  boat(ctx, c) {
    ctx.fillStyle = c.hull;
    ctx.beginPath();
    ctx.moveTo(-10, 3);
    ctx.lineTo(10, 3);
    ctx.lineTo(6, 8);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fill();
    triangle(ctx, [0, -11, 0, 1, 9, 1], c.sail[0]);
    triangle(ctx, [-1.5, -8, -1.5, 1, -8, 1], c.sail[1]);
  },
};

export function drawScenery(
  ctx: Ctx,
  kind: SceneryKind,
  x: number,
  y: number,
  scale: number,
  c: Art,
) {
  if (scale <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  DRAW[kind](ctx, c);
  ctx.restore();
}

export function drawCompass(ctx: Ctx, x: number, y: number, c: Art) {
  ctx.save();
  ctx.translate(x, y);
  dot(ctx, 0, 0, 17, c.compassFace);
  for (let i = 0; i < 4; i++) {
    triangle(ctx, [-3.5, 0, 0, -14, 3.5, 0], i === 0 ? c.compassNorth : c.compassOther);
    ctx.rotate(Math.PI / 2);
  }
  dot(ctx, 0, 0, 2.5, c.compassFace);
  ctx.fillStyle = c.compassText;
  ctx.font = "700 9px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("N", 0, -22);
  ctx.restore();
}

const VEHICLES: Record<string, string> = {
  car_cab: "🚕",
  bus: "🚌",
  train: "🚆",
  flight: "✈️",
  bike: "🛵",
  walk: "🚶",
};

/** The traveller on the current leg; a backpack when no mode is chosen. */
export function drawVehicle(
  ctx: Ctx,
  mode: string | null | undefined,
  x: number,
  y: number,
  c: Art,
) {
  ctx.save();
  dot(ctx, x, y, 17, c.vehicleHalo);
  dot(ctx, x, y, 13, c.vehicleFace);
  ctx.font = "15px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(VEHICLES[mode ?? ""] ?? "🎒", x, y + 1);
  ctx.restore();
}
