import { cn } from "@/lib/utils";

/**
 * TripSplit's illustration set: one soft editorial style, drawn in the theme's
 * colours so it suits light and dark. Gentle ink outlines, flat fills, a little
 * gold. All decorative (aria-hidden); the text around them says what matters.
 * Motion classes come from globals.css and stop under reduced motion.
 */

type ArtProps = { className?: string };

const line = {
  stroke: "var(--art-ink)",
  strokeOpacity: 0.75,
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function Cloud({
  x,
  y,
  scale = 1,
  className,
}: {
  x: number;
  y: number;
  scale?: number;
  className?: string;
}) {
  return (
    // Position on the outer group, motion on the inner one: a CSS animation
    // would otherwise replace the SVG transform and move the cloud to 0,0.
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g className={className}>
        <path
          d="M8 22h44a10 10 0 0 0 0-20 14 14 0 0 0-26-4A11 11 0 0 0 8 22Z"
          fill="var(--art-cloud)"
          {...line}
          strokeOpacity={0.25}
        />
      </g>
    </g>
  );
}

/** A small plane crossing soft clouds, its dotted trail behind it. */
export function PlaneArt({ className }: ArtProps) {
  return (
    <svg
      viewBox="0 0 220 120"
      aria-hidden
      className={cn("h-28 w-auto", className)}
    >
      <circle
        cx="176"
        cy="30"
        r="16"
        fill="var(--art-sun-glow)"
        className="art-glow"
      />
      <circle cx="176" cy="30" r="9" fill="var(--art-sun)" />
      <Cloud x={14} y={64} scale={1.2} className="art-cloud" />
      <Cloud x={140} y={78} scale={0.9} className="art-cloud art-cloud-slow" />
      <path
        d="M18 92c40-6 60-40 104-44"
        fill="none"
        stroke="var(--art-trail)"
        strokeWidth="1.8"
        strokeDasharray="1 7"
        strokeLinecap="round"
        className="art-march"
      />
      <g className="art-drift">
        <g transform="translate(118 30) rotate(-12)">
          <path
            d="M4 18 46 14c6 0 9 3 9 6s-3 5-9 5L6 26Z"
            fill="var(--art-paper)"
            {...line}
          />
          <path d="m22 17 12-15h6l-6 15Z" fill="var(--art-sun)" {...line} />
          <path d="m22 25 10 13h6l-5-13Z" fill="var(--art-sun)" {...line} />
          <path d="M4 18 0 8h5l7 10Z" fill="var(--art-trail)" {...line} />
          <g fill="var(--art-ink)" opacity="0.6">
            <circle cx="36" cy="19.5" r="1.3" />
            <circle cx="41" cy="19.5" r="1.3" />
            <circle cx="31" cy="19.5" r="1.3" />
          </g>
        </g>
      </g>
      <Cloud x={70} y={40} scale={0.7} className="art-cloud" />
    </svg>
  );
}

/** A little bus on a road. */
export function BusArt({ className }: ArtProps) {
  return (
    <svg
      viewBox="0 0 130 80"
      aria-hidden
      className={cn("h-20 w-auto", className)}
    >
      <path d="M4 70h122" {...line} strokeOpacity={0.3} strokeDasharray="6 6" />
      <g className="art-rumble">
        <rect
          x="16"
          y="18"
          width="94"
          height="42"
          rx="10"
          fill="var(--art-sun)"
          {...line}
        />
        <path d="M16 44h94" {...line} strokeOpacity={0.4} />
        <g fill="var(--art-paper)" {...line} strokeOpacity={0.5}>
          <rect x="24" y="25" width="16" height="13" rx="3" />
          <rect x="45" y="25" width="16" height="13" rx="3" />
          <rect x="66" y="25" width="16" height="13" rx="3" />
          <rect x="88" y="25" width="15" height="26" rx="3" />
        </g>
        <rect
          x="104"
          y="48"
          width="6"
          height="5"
          rx="1.5"
          fill="var(--art-paper)"
        />
        <rect
          x="30"
          y="10"
          width="40"
          height="8"
          rx="3"
          fill="var(--art-trail)"
          {...line}
        />
      </g>
      <g fill="var(--art-ink)">
        <circle cx="38" cy="62" r="8" />
        <circle cx="90" cy="62" r="8" />
      </g>
      <g fill="var(--art-paper)">
        <circle cx="38" cy="62" r="3" />
        <circle cx="90" cy="62" r="3" />
      </g>
    </svg>
  );
}

/** A train with a carriage, puffing as it goes. */
export function TrainArt({ className }: ArtProps) {
  return (
    <svg
      viewBox="0 0 170 84"
      aria-hidden
      className={cn("h-20 w-auto", className)}
    >
      <g fill="var(--art-cloud)" {...line} strokeOpacity={0.25}>
        <circle cx="128" cy="18" r="7" className="art-puff" />
        <circle cx="140" cy="10" r="5" className="art-puff art-puff-2" />
        <circle cx="150" cy="5" r="3.5" className="art-puff art-puff-3" />
      </g>
      <path d="M2 74h166" {...line} strokeOpacity={0.35} />
      <path
        d="M8 78h4m14 0h4m14 0h4m14 0h4m14 0h4m14 0h4m14 0h4m14 0h4m14 0h4"
        {...line}
        strokeOpacity={0.3}
      />
      <g className="art-rumble">
        <rect
          x="8"
          y="32"
          width="62"
          height="32"
          rx="6"
          fill="var(--art-paper)"
          {...line}
        />
        <g fill="var(--art-sky)" {...line} strokeOpacity={0.45}>
          <rect x="15" y="38" width="13" height="11" rx="2.5" />
          <rect x="32" y="38" width="13" height="11" rx="2.5" />
          <rect x="49" y="38" width="13" height="11" rx="2.5" />
        </g>
        <path d="M8 55h62" stroke="var(--art-sun)" strokeWidth="3" />
        <path d="M70 52h8" {...line} />
        <path
          d="M78 64V28a6 6 0 0 1 6-6h22v42Z"
          fill="var(--art-trail)"
          {...line}
        />
        <rect
          x="84"
          y="28"
          width="14"
          height="12"
          rx="2.5"
          fill="var(--art-sky)"
          {...line}
          strokeOpacity={0.45}
        />
        <path
          d="M106 64V40h18c6 0 10 4 10 10v14Z"
          fill="var(--art-sun)"
          {...line}
        />
        <rect
          x="118"
          y="20"
          width="9"
          height="20"
          rx="2"
          fill="var(--art-ink)"
        />
        <path d="m134 64 8 0-4-8h-4Z" fill="var(--art-ink)" opacity="0.7" />
      </g>
      <g fill="var(--art-ink)">
        {[22, 54, 90, 118].map((x) => (
          <circle key={x} cx={x} cy="66" r="6.5" />
        ))}
      </g>
      <g fill="var(--art-sun)">
        {[22, 54, 90, 118].map((x) => (
          <circle key={x} cx={x} cy="66" r="2.2" />
        ))}
      </g>
    </svg>
  );
}

/** A suitcase with a passport and a swinging luggage tag. */
export function LuggageArt({ className }: ArtProps) {
  return (
    <svg
      viewBox="0 0 150 120"
      aria-hidden
      className={cn("h-28 w-auto", className)}
    >
      <ellipse
        cx="72"
        cy="110"
        rx="56"
        ry="5"
        fill="var(--art-ink)"
        opacity="0.08"
      />
      <path
        d="M50 24v-8a6 6 0 0 1 6-6h24a6 6 0 0 1 6 6v8"
        fill="none"
        {...line}
        strokeWidth={3}
      />
      <rect
        x="28"
        y="24"
        width="80"
        height="80"
        rx="12"
        fill="var(--art-sun)"
        {...line}
      />
      <path
        d="M48 24v80M88 24v80"
        stroke="var(--art-trail)"
        strokeWidth="5"
        opacity="0.8"
      />
      <rect
        x="40"
        y="56"
        width="56"
        height="16"
        rx="3"
        fill="var(--art-paper)"
        {...line}
        strokeOpacity={0.5}
      />
      <path
        d="M50 64h36"
        {...line}
        strokeOpacity={0.35}
        strokeDasharray="2 4"
      />
      <g fill="var(--art-ink)">
        <circle cx="40" cy="106" r="4" />
        <circle cx="96" cy="106" r="4" />
      </g>
      <g className="art-swing" style={{ transformOrigin: "100px 30px" }}>
        <path
          d="M100 30c4 8 10 14 18 18"
          fill="none"
          {...line}
          strokeOpacity={0.6}
        />
        <g transform="translate(110 44) rotate(24)">
          <path d="M0 6 8 0h22v26H8L0 20Z" fill="var(--art-paper)" {...line} />
          <circle cx="7" cy="13" r="2" fill="var(--art-ink)" opacity="0.5" />
          <path d="M14 9h12M14 14h10M14 19h12" {...line} strokeOpacity={0.4} />
        </g>
      </g>
      <g transform="translate(4 70) rotate(-10)">
        <rect width="30" height="40" rx="4" fill="var(--art-passport)" {...line} />
        <circle
          cx="15"
          cy="16"
          r="7"
          fill="none"
          stroke="var(--art-sun)"
          strokeWidth="1.6"
        />
        <path
          d="M8 16h14M15 9c-3 4-3 10 0 14M15 9c3 4 3 10 0 14"
          fill="none"
          stroke="var(--art-sun)"
          strokeWidth="1.2"
        />
        <path
          d="M8 30h14"
          stroke="var(--art-sun)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/** A perforated destination stamp with a little landscape. */
export function StampArt({
  className,
  label = "Bon voyage",
}: ArtProps & { label?: string }) {
  const holes = [];
  for (let i = 0; i <= 10; i++) {
    const p = 6 + i * 8.8;
    holes.push([p, 2], [p, 110], [2, p + 2], [98, p + 2]);
  }
  return (
    <svg
      viewBox="0 0 100 112"
      aria-hidden
      className={cn("h-28 w-auto", className)}
    >
      <rect x="2" y="2" width="96" height="108" fill="var(--art-paper)" />
      <g fill="var(--stamp-hole, hsl(var(--card)))">
        {holes.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3" />
        ))}
      </g>
      <rect
        x="12"
        y="12"
        width="76"
        height="70"
        rx="3"
        fill="var(--art-sky)"
        {...line}
        strokeOpacity={0.4}
      />
      <circle cx="66" cy="34" r="9" fill="var(--art-sun)" />
      <path d="M12 82V62l18-18 12 12 16-20 30 30v16Z" fill="var(--art-mount)" />
      <path d="M12 82V72c20-8 44 4 76-4v14Z" fill="var(--art-dune-2)" />
      <text
        x="50"
        y="98"
        textAnchor="middle"
        fontSize="9"
        fontWeight="700"
        letterSpacing="1.5"
        fill="var(--art-trail)"
      >
        {label.toUpperCase()}
      </text>
    </svg>
  );
}

/** A folded map with a dotted route and a pin. */
export function MapArt({ className }: ArtProps) {
  return (
    <svg
      viewBox="0 0 160 110"
      aria-hidden
      className={cn("h-24 w-auto", className)}
    >
      <path
        d="M10 20 52 8l50 12 48-12v82l-48 12-50-12-42 12Z"
        fill="var(--art-map)"
        {...line}
      />
      <path d="M52 8v82M102 20v82" {...line} strokeOpacity={0.25} />
      <path
        d="M10 60c24-10 40 8 62-4s34-30 56-20"
        fill="none"
        stroke="var(--art-water-2)"
        strokeWidth="5"
        opacity="0.6"
      />
      <path
        d="M24 84c14-18 30-10 44-28s28-6 40-22 18-12 26-14"
        fill="none"
        stroke="var(--art-trail)"
        strokeWidth="1.8"
        strokeDasharray="1 6"
        strokeLinecap="round"
        className="art-march"
      />
      <circle cx="24" cy="84" r="3.5" fill="var(--art-trail)" />
      <g className="art-float">
        <path
          d="M134 22c0-7-5-12-11-12s-11 5-11 12c0 9 11 18 11 18s11-9 11-18Z"
          fill="var(--art-trail)"
          {...line}
        />
        <circle cx="123" cy="21" r="4" fill="var(--art-paper)" />
      </g>
    </svg>
  );
}
