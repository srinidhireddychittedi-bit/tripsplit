import { cn } from "@/lib/utils";

const STEPS = ["Add expenses", "Close the trip", "Confirm payments"];

/** Where the group is on the way to being square. */
export function SettlementSteps({ current }: { current: number }) {
  return (
    <ol aria-label="Steps to settle up" className="grid grid-cols-3 gap-2 text-center text-xs sm:text-sm">
      {STEPS.map((label, i) => (
        <li
          key={label}
          aria-current={i === current ? "step" : undefined}
          className={cn(
            "grid content-start justify-items-center gap-1.5 border-t-2 border-dashed pt-2 text-muted-foreground",
            i <= current && "border-coral",
            i === current && "font-semibold text-primary",
          )}
        >
          <span
            className={cn(
              "grid size-6 place-items-center rounded-full border bg-card text-xs",
              i === current && "border-coral bg-coral text-coral-foreground",
            )}
          >
            {i + 1}
          </span>
          {label}
        </li>
      ))}
    </ol>
  );
}
