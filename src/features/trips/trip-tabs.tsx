"use client";

import { NavPending } from "@/components/nav-pending";
import { cn } from "@/lib/utils";
import { ChartColumn, Map, ReceiptText, Scale, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  ["", "Route", Map],
  ["/expenses", "Expenses", ReceiptText],
  ["/balances", "Balances", Scale],
  ["/summary", "Summary", ChartColumn],
  ["/members", "Members", Users],
] as const;

/** All five places in a trip, always in view, even on a narrow phone. */
export function TripTabs({ tripId }: { tripId: string }) {
  const pathname = usePathname();
  const base = `/trips/${tripId}`;

  return (
    <nav aria-label="Trip" className="border-b bg-card/60">
      <div className="mx-auto grid max-w-2xl grid-cols-5">
        {TABS.map(([path, label, Icon]) => {
          const active = path ? pathname.startsWith(base + path) : pathname === base;
          return (
            <Link
              key={label}
              href={base + path}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex flex-col items-center gap-1 border-b-2 border-transparent py-2 text-[0.7rem] text-muted-foreground sm:flex-row sm:justify-center sm:gap-2 sm:py-3 sm:text-sm",
                active && "border-coral font-semibold text-primary",
              )}
            >
              <Icon className="size-[1.15rem] sm:size-4" aria-hidden />
              {label}
              <NavPending />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
