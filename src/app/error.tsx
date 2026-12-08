"use client";

import { PageContainer } from "@/components/page-container";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <PageContainer className="grid justify-items-center gap-4 py-24 text-center">
      <h1 className="text-primary">Something went wrong</h1>
      <p className="text-muted-foreground">
        Your data is safe. Check your connection and try again.
      </p>
      <div className="flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/">Go home</Link>
        </Button>
      </div>
      {/* Matches the server log entry, so a report can be traced. */}
      {error.digest && (
        <p className="text-xs text-muted-foreground">Reference: {error.digest}</p>
      )}
    </PageContainer>
  );
}
