import { SKETCH, sketchLayout } from "./sketch-layout";

/** A gentle arc from one place to the next. */
function arc(a: { x: number; y: number }, b: { x: number; y: number }) {
  const cx = (a.x + b.x) / 2 + (b.y - a.y) * 0.22;
  const cy = (a.y + b.y) / 2 - (b.x - a.x) * 0.22;
  return `Q${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

/**
 * The route drawn as a journal map: plain SVG from the server, so it costs no
 * script. Stop positions are real; the contour lines and hills are ornament.
 */
export function RouteSketch({
  stops,
}: {
  stops: { name: string; lat: number; lon: number; order?: number }[];
}) {
  const pins = sketchLayout(stops);
  const { width, height } = SKETCH;
  const route = pins
    .map((pin, i) =>
      i ? arc(pins[i - 1], pin) : `M${pin.x.toFixed(1)} ${pin.y.toFixed(1)}`,
    )
    .join("");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Route: ${stops.map((s) => s.name).join(", then ")}`}
      className="block h-auto w-full rounded-xl bg-[var(--art-map)]"
    >
      <g fill="none" stroke="var(--art-contour)" strokeWidth="1">
        <path d="M-10 62c40-30 84 6 120-14s58-52 104-44" />
        <path d="M-10 82c46-30 88 8 128-14s58-48 108-40" />
        <path d="M150 270c10-46 62-34 90-62s34-60 130-52" />
        <path d="M174 270c8-34 54-26 84-52s36-48 112-42" />
      </g>
      <g fill="var(--art-mount-2)">
        <path d="m22 232 20-30 20 30Z" />
        <path d="m48 232 15-21 15 21Z" fill="var(--art-mount)" />
        <path d="m300 52 14-22 14 22Z" />
      </g>
      <g transform="translate(334 232)">
        <circle r="13" fill="var(--art-paper)" />
        <path d="M0-11 3 0H-3Z" fill="var(--art-trail)" />
        <path d="M0 11-3 0H3Z" fill="var(--art-mount-2)" />
      </g>
      <path
        d={route}
        pathLength={1}
        fill="none"
        stroke="var(--art-route-glow)"
        strokeWidth="8"
        strokeLinecap="round"
        className="draw-in"
      />
      <path
        d={route}
        fill="none"
        stroke="var(--art-trail)"
        strokeWidth="2.2"
        strokeDasharray="1.5 6"
        strokeLinecap="round"
        className="art-march fade-late"
      />
      {pins.map((pin, i) => (
        <g key={i}>
          <path
            d={`M${pin.x} ${pin.y}L${pin.headX} ${pin.headY}`}
            stroke="var(--art-trail)"
            strokeWidth="2"
          />
          <circle cx={pin.x} cy={pin.y} r="2.5" fill="var(--art-trail)" />
          <circle
            cx={pin.headX}
            cy={pin.headY}
            r="10"
            fill="var(--art-trail)"
          />
          <circle cx={pin.headX} cy={pin.headY} r="7" fill="var(--art-paper)" />
          <text
            x={pin.headX}
            y={pin.headY + 3.5}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="var(--art-trail)"
          >
            {stops[i].order ?? i + 1}
          </text>
        </g>
      ))}
      {pins.map(
        ({ label }, i) =>
          label && (
            <g key={i}>
              <rect
                x={label.x}
                y={label.y}
                width={label.width}
                height="18"
                rx="9"
                fill="var(--art-paper)"
              />
              <text
                x={label.x + label.width / 2}
                y={label.y + 12.5}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="var(--art-ink)"
              >
                {label.text}
              </text>
            </g>
          ),
      )}
    </svg>
  );
}
