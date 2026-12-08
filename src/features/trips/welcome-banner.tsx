import { StampArt } from "@/components/travel/art";
import { Monkey } from "@/components/travel/monkey";
import type { CSSProperties } from "react";

/** The one-time celebration shown after a trip is created. */
export function WelcomeBanner() {
  return (
    <div
      role="status"
      className="celebrate relative flex items-center gap-4 overflow-hidden rounded-2xl border border-sun/60 bg-accent px-5 py-3 [--stamp-hole:hsl(var(--accent))]"
    >
      <span aria-hidden className="confetti">
        {Array.from({ length: 12 }, (_, i) => (
          <i key={i} style={{ "--i": i } as CSSProperties} />
        ))}
      </span>
      <StampArt label="Trip created" className="stamp-in h-20 shrink-0" />
      <Monkey hop className="h-16 shrink-0" />
      <p className="text-sm">
        <span className="block text-base font-semibold text-primary">Your trip is ready!</span>
        Invite your friends with the button above, then add your stops below.
      </p>
    </div>
  );
}
