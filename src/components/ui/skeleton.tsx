import { cn } from "@/lib/utils";

export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div aria-hidden className={cn("rounded-2xl bg-muted motion-safe:animate-pulse", className)} {...props} />;
}
