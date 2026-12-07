import { PageContainer } from "@/components/page-container";

export default function Loading() {
  return (
    <PageContainer className="grid gap-4" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div className="h-8 w-40 animate-pulse rounded bg-muted" />
      <div className="h-32 animate-pulse rounded-lg bg-muted" />
      <div className="h-32 animate-pulse rounded-lg bg-muted" />
    </PageContainer>
  );
}
