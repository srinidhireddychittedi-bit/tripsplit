"use client";

import { Skeleton } from "@/components/ui/skeleton";
import dynamic from "next/dynamic";

/** The globe and its map data are downloaded only when this is first shown. */
export const LazyGlobe = dynamic(() => import("./globe").then((m) => m.Globe), {
  ssr: false,
  loading: () => <Skeleton className="mx-auto aspect-square w-full max-w-sm" />,
});
