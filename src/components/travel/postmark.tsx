import { cn } from "@/lib/utils";

/** A cancellation mark with a trip's starting date. Decorative: say it in text too. */
export function Postmark({ date, className }: { date: string; className?: string }) {
  const day = new Date(`${date}T00:00:00Z`);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(day).toUpperCase();

  return (
    <svg aria-hidden viewBox="0 0 112 64" className={cn("h-14 w-auto text-coral", className)}>
      <g fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.7">
        <circle cx="32" cy="32" r="29" />
        <circle cx="32" cy="32" r="23" />
        <path d="M62 22c8-6 14 6 22 0s14 6 24 0M62 32c8-6 14 6 22 0s14 6 24 0M62 42c8-6 14 6 22 0s14 6 24 0" />
      </g>
      <g fill="currentColor" textAnchor="middle" fontWeight="700">
        <text x="32" y="33" fontSize="17">{part({ day: "2-digit" })}</text>
        <text x="32" y="44" fontSize="8" letterSpacing="1">
          {part({ month: "short" })} {part({ year: "2-digit" })}
        </text>
      </g>
    </svg>
  );
}
