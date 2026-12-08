"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { tripRevision } from "./revision";

const EVERY_MS = 10_000;

/**
 * Shows other people's changes without a reload: while the tab is visible it
 * checks the trip's change counter every few seconds and refreshes the page
 * when it moved. One small query; nothing is fetched when nothing changed.
 */
export function LiveRefresh({ tripId }: { tripId: string }) {
  const router = useRouter();
  const seen = useRef<number | null>(null);

  useEffect(() => {
    let stopped = false;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      const now = await tripRevision(tripId).catch(() => null);
      if (stopped || now === null) return;
      if (seen.current !== null && now !== seen.current) router.refresh();
      seen.current = now;
    };
    check();
    const timer = setInterval(check, EVERY_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [tripId, router]);

  return null;
}
