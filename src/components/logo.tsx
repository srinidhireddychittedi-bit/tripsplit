import { cn } from "@/lib/utils";
import { Route } from "lucide-react";
import Link from "next/link";

export function Logo({
  href = "/",
  className,
}: {
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex w-fit items-center gap-2 text-lg font-bold tracking-tight text-foreground",
        className,
      )}
    >
      <span className="grid size-8 place-items-center rounded-xl bg-primary">
        <Route className="size-5 text-sun dark:text-primary-foreground" aria-hidden />
      </span>
      TripSplit
    </Link>
  );
}
