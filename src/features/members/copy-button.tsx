"use client";

import { Button } from "@/components/ui/button";
import { useState } from "react";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setStatus("copied");
        } catch {
          setStatus("failed");
        }
      }}
    >
      <span aria-live="polite">
        {status === "copied" ? "Copied" : status === "failed" ? "Select and copy it" : label}
      </span>
    </Button>
  );
}
