import { PageContainer } from "@/components/page-container";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageContainer className="grid max-w-2xl gap-4" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-11 w-48" />
      <Skeleton className="h-32" />
      <Skeleton className="h-24" />
    </PageContainer>
  );
}
