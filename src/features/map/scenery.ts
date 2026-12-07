/**
 * Hand-drawn decorations for the close-up map. They are ornament only and say
 * nothing about what is really there; coastlines and places are the real data.
 */
export type SceneryKind = "meadow" | "pine" | "tree" | "hill" | "flower" | "wave" | "boat";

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

const DRAW: Record<SceneryKind, (ctx: Ctx) => void> = {
  meadow(ctx) {
    ctx.fillStyle = "rgba(176,205,142,0.24)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 19, -0.3, 0, 2 * Math.PI);
    ctx.fill();
  },
  pine(ctx) {
    ctx.fillStyle = "#a98567";
    ctx.fillRect(-1.2, 3, 2.4, 6);
    triangle(ctx, [-7, 4, 0, -7, 7, 4], "#6f9a72");
    triangle(ctx, [-5.5, -2, 0, -11, 5.5, -2], "#82ad83");
  },
  tree(ctx) {
    ctx.fillStyle = "#a98567";
    ctx.fillRect(-1.2, 2, 2.4, 7);
    dot(ctx, -3.5, 0, 4.5, "#8cb57f");
    dot(ctx, 3.5, 0, 4.5, "#8cb57f");
    dot(ctx, 0, -4, 5.5, "#a2c690");
  },
  hill(ctx) {
    triangle(ctx, [-17, 8, -5, -9, 7, 8], "#c9b9a4");
    triangle(ctx, [-3, 8, 8, -4, 19, 8], "#b6a58f");
    triangle(ctx, [-8.5, -4, -5, -9, -1.5, -4], "#fbf7ee");
  },
  flower(ctx) {
    for (const [x, y] of [[-6, 2], [5, -3], [3, 6]]) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 2 * Math.PI;
        dot(ctx, x + 2.2 * Math.cos(a), y + 2.2 * Math.sin(a), 1.6, "#fffaf3");
      }
      dot(ctx, x, y, 1.4, "#eba85f");
    }
  },
  wave(ctx) {
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.quadraticCurveTo(-4.5, -5, 0, 0);
    ctx.quadraticCurveTo(4.5, 5, 9, 0);
    ctx.stroke();
  },
  boat(ctx) {
    ctx.fillStyle = "#b98a66";
    ctx.beginPath();
    ctx.moveTo(-10, 3);
    ctx.lineTo(10, 3);
    ctx.lineTo(6, 8);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fill();
    triangle(ctx, [0, -11, 0, 1, 9, 1], "#fffaf3");
    triangle(ctx, [-1.5, -8, -1.5, 1, -8, 1], "#f0b8a0");
  },
};

export function drawScenery(ctx: Ctx, kind: SceneryKind, x: number, y: number, scale: number) {
  if (scale <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  DRAW[kind](ctx);
  ctx.restore();
}

export function drawCompass(ctx: Ctx, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  dot(ctx, 0, 0, 17, "rgba(255,251,244,0.9)");
  for (let i = 0; i < 4; i++) {
    triangle(ctx, [-3.5, 0, 0, -14, 3.5, 0], i === 0 ? "#c9603f" : "#b8a99a");
    ctx.rotate(Math.PI / 2);
  }
  dot(ctx, 0, 0, 2.5, "#fffbf4");
  ctx.fillStyle = "#2f4a42";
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
export function drawVehicle(ctx: Ctx, mode: string | null | undefined, x: number, y: number) {
  ctx.save();
  ctx.shadowColor = "rgba(255,150,105,0.9)";
  ctx.shadowBlur = 14;
  dot(ctx, x, y, 13, "#fffbf4");
  ctx.shadowBlur = 0;
  ctx.font = "15px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(VEHICLES[mode ?? ""] ?? "🎒", x, y + 1);
  ctx.restore();
}
