"use client";

import { NavPending } from "@/components/nav-pending";
import { cn } from "@/lib/utils";
import { LayoutDashboard, UserPlus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/dashboard", label: "Trips", icon: LayoutDashboard },
  { href: "/join", label: "Join", icon: UserPlus },
];

/** Bottom bar on phones, inline links from the sm breakpoint up. */
export function AppNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-card pb-[env(safe-area-inset-bottom)] sm:static sm:gap-1 sm:border-0 sm:bg-transparent sm:pb-0"
    >
      {LINKS.map(({ href, label, icon: Icon }) => {
        // A single trip's pages belong to "Trips".
        const active =
          pathname === href ||
          pathname.startsWith(`${href}/`) ||
          (href === "/dashboard" && pathname.startsWith("/trips/"));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex flex-1 flex-col items-center gap-1 py-2 text-xs text-muted-foreground sm:flex-row sm:gap-2 sm:rounded-md sm:px-3 sm:text-sm",
              active && "font-semibold text-primary sm:bg-secondary",
            )}
          >
            <Icon className="size-5 sm:size-4" aria-hidden />
            {label}
            <NavPending />
          </Link>
        );
      })}
    </nav>
  );
}
