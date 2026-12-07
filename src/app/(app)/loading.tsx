import { PageContainer } from "@/components/page-container";
import { Monkey } from "@/components/travel/monkey";

export default function Loading() {
  return (
    <PageContainer className="grid justify-items-center gap-3 py-16" aria-busy="true">
      <Monkey hop />
      <p className="text-sm text-muted-foreground">Loading…</p>
    </PageContainer>
  );
}
