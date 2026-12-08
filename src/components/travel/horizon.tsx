import { cn } from "@/lib/utils";

const STARS = [
  [60, 24, 1.2], [148, 14, 0.9], [210, 52, 1.1], [300, 20, 1.4], [372, 44, 0.9],
  [430, 12, 1.2], [508, 36, 1], [560, 18, 0.8], [700, 26, 1.3], [760, 50, 1],
];

/** The one landscape of the app: it closes a page like the edge of a postcard. */
export function Horizon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 800 150"
      preserveAspectRatio="xMidYMax slice"
      className={cn("pointer-events-none block h-auto max-h-64 min-h-20 w-full", className)}
    >
      {/* Stars come out only at night. */}
      <g fill="var(--art-star)">
        {STARS.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} className="art-twinkle" style={{ animationDelay: `${i * 0.37}s` }} />
        ))}
      </g>
      <circle cx="640" cy="62" r="44" fill="var(--art-sun-glow)" className="art-glow" />
      <circle cx="640" cy="62" r="26" fill="var(--art-sun)" />
      <path d="M0 150V108l96-50 54 38 84-66 92 78 62-34 74 44 88-58 86 52 66-30 98 56v12Z" fill="var(--art-mount)" />
      <path d="M0 150V122l140-40 70 30 120-50 100 56 90-30 130 40 150-26v48Z" fill="var(--art-mount-2)" opacity="0.55" />
      <path d="m234 30 20 17-12-2-9 8-9-6Z" fill="var(--art-snow)" />
      <path d="M0 150v-30c110-40 190-8 290-4s170-30 270-18 150 34 240 16v36Z" fill="var(--art-dune)" />
      <path d="M0 150v-14c150-22 270 10 420 2s260-28 380-6v18Z" fill="var(--art-dune-2)" />
      <g fill="var(--art-tree)">
        <path d="m92 128 8-20 8 20Zm20 4 7-17 7 17Zm560-6 8-20 8 20Zm22 3 6-15 6 15Z" />
      </g>
      <path
        d="M40 46c90-34 170 26 270-6"
        fill="none"
        stroke="var(--art-trail)"
        strokeOpacity="0.55"
        strokeWidth="1.6"
        strokeDasharray="1 7"
        strokeLinecap="round"
        className="art-march"
      />
      <g className="art-drift">
        <path d="m312 39 20-7-9 12-4-3Z" fill="var(--art-trail)" fillOpacity="0.85" />
      </g>
    </svg>
  );
}
