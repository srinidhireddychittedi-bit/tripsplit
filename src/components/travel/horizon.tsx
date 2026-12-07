import { cn } from "@/lib/utils";

/** The one landscape of the app: it closes a page like the edge of a postcard. */
export function Horizon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 800 150"
      preserveAspectRatio="xMidYMax slice"
      className={cn("pointer-events-none block h-auto max-h-64 min-h-20 w-full", className)}
    >
      <circle cx="640" cy="62" r="26" fill="#f0cdb8" />
      <path d="M0 150V108l96-50 54 38 84-66 92 78 62-34 74 44 88-58 86 52 66-30 98 56v12Z" fill="#cfe0ea" />
      <path d="m234 30 20 17-12-2-9 8-9-6Z" fill="#fffcf6" />
      <path d="M0 150v-30c110-40 190-8 290-4s170-30 270-18 150 34 240 16v36Z" fill="#c9d6c0" />
      <path d="M0 150v-14c150-22 270 10 420 2s260-28 380-6v18Z" fill="#b3c4aa" />
      <g fill="#7f9a82">
        <path d="m92 128 8-20 8 20Zm20 4 7-17 7 17Zm560-6 8-20 8 20Zm22 3 6-15 6 15Z" />
      </g>
      <path d="M40 46c90-34 170 26 270-6" fill="none" stroke="#a9553a" strokeOpacity="0.5" strokeWidth="1.6" strokeDasharray="1 7" strokeLinecap="round" />
      <path d="m312 39 20-7-9 12-4-3Z" fill="#a9553a" fillOpacity="0.7" />
    </svg>
  );
}
