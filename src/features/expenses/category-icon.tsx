import { cn } from "@/lib/utils";
import { BedDouble, Bus, ShoppingBag, Sparkles, Ticket, UtensilsCrossed } from "lucide-react";

const ICONS = {
  stay: [BedDouble, "bg-lavender"],
  food: [UtensilsCrossed, "bg-sun/50"],
  transport: [Bus, "bg-sky"],
  activities: [Ticket, "bg-sage"],
  shopping: [ShoppingBag, "bg-peach/30"],
  other: [Sparkles, "bg-muted"],
} as const;

/** Decorative: the category is also written beside it. */
export function CategoryIcon({ category }: { category: string }) {
  const [Icon, tint] = ICONS[category as keyof typeof ICONS] ?? ICONS.other;
  return (
    <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tint)}>
      <Icon className="size-5 text-primary" />
    </span>
  );
}
