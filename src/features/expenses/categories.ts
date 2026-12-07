/** Kept free of Zod so the browser does not download it. */
export const CATEGORIES = {
  stay: "Stay",
  food: "Food",
  transport: "Transport",
  activities: "Activities",
  shopping: "Shopping",
  other: "Other",
} as const;

export const categoryLabel = (category: string) =>
  CATEGORIES[category as keyof typeof CATEGORIES] ?? category;
