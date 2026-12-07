import { cn } from "@/lib/utils";

/** Our own mascot: a monkey with a sun hat and a backpack. Decorative only. */
export function Monkey({ className, hop = false }: { className?: string; hop?: boolean }) {
  return (
    <svg
      viewBox="0 0 120 132"
      aria-hidden
      className={cn("h-28 w-auto", hop && "monkey-hop", className)}
    >
      <path
        className="monkey-tail"
        d="M80 100c26 6 34-18 20-25-9-4-15 6-7 10"
        fill="none"
        stroke="#a8744f"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <rect x="66" y="68" width="24" height="32" rx="10" fill="#8fb8a8" />
      <rect x="72" y="80" width="14" height="12" rx="4" fill="#6f9c8b" />
      <ellipse cx="58" cy="94" rx="21" ry="24" fill="#b9825a" />
      <ellipse cx="55" cy="97" rx="12" ry="16" fill="#f4dcc0" />
      <path d="M66 72c4 8 4 22 0 28" fill="none" stroke="#6f9c8b" strokeWidth="4" />
      <g fill="#a8744f">
        <ellipse cx="46" cy="119" rx="10" ry="6" />
        <ellipse cx="72" cy="119" rx="10" ry="6" />
      </g>
      <path
        d="M42 86C30 90 24 80 24 70"
        fill="none"
        stroke="#a8744f"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <circle cx="24" cy="68" r="5" fill="#f4dcc0" />
      <g fill="#b9825a">
        <circle cx="29" cy="46" r="12" />
        <circle cx="87" cy="46" r="12" />
        <circle cx="58" cy="48" r="29" />
      </g>
      <g fill="#f4dcc0">
        <circle cx="29" cy="46" r="6.5" />
        <circle cx="87" cy="46" r="6.5" />
        <path d="M58 40c6-9 23-5 21 10 8 18-7 25-21 25S29 68 37 50c-2-15 15-19 21-10Z" />
      </g>
      <g fill="#3b2a24">
        <circle cx="48" cy="52" r="3.6" />
        <circle cx="68" cy="52" r="3.6" />
        <ellipse cx="58" cy="60" rx="3" ry="2" />
      </g>
      <g fill="#fff">
        <circle cx="49.2" cy="50.8" r="1.2" />
        <circle cx="69.2" cy="50.8" r="1.2" />
      </g>
      <path
        d="M51 65q7 6 14 0"
        fill="none"
        stroke="#3b2a24"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <g fill="#f2a98f" opacity="0.7">
        <circle cx="41" cy="61" r="4" />
        <circle cx="75" cy="61" r="4" />
      </g>
      <path d="M35 26c3-24 43-24 46 0Z" fill="#f6d9a8" />
      <ellipse cx="58" cy="27" rx="34" ry="6" fill="#efc98c" />
      <path d="M37 21c12 4 30 4 42 0" fill="none" stroke="#c9a7d8" strokeWidth="5" />
    </svg>
  );
}
