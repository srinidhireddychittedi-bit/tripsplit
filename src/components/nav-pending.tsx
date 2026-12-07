"use client";

import { useLinkStatus } from "next/link";

/** A quiet bar under a link while its page is on the way. */
export function NavPending() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span
      data-pending
      aria-hidden
      className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-coral motion-safe:animate-pulse"
    />
  ) : null;
}
