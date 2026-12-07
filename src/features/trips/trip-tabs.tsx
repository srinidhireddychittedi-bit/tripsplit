"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  ["", "Route"],
  ["/expenses", "Expenses"],
  ["/balances", "Balances"],
  ["/summary", "Summary"],
  ["/members", "Members"],
];

export function TripTabs({ tripId }: { tripId: string }) {
  const pathname = usePathname();
  const base = `/trips/${tripId}`;

  return (
    <nav aria-label="Trip" className="border-b border-white/70 bg-card/70 backdrop-blur">
      <div className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-2 sm:px-4">
        {TABS.map(([path, label]) => {
          const active = path ? pathname.startsWith(base + path) : pathname === base;
          return (
            <Link
              key={label}
              href={base + path}
              aria-current={active ? "page" : undefined}
              className={cn(
                "whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-sm text-muted-foreground",
                active && "border-coral font-semibold text-primary",
              )}
            >
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
