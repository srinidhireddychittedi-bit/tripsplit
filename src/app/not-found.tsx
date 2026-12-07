import { PageContainer } from "@/components/page-container";
import { Monkey } from "@/components/travel/monkey";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function NotFound() {
  return (
    <PageContainer className="grid justify-items-center gap-4 py-24 text-center">
      <Monkey />
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-muted-foreground">That stop is not on the route.</p>
      <Button asChild>
        <Link href="/">Go home</Link>
      </Button>
    </PageContainer>
  );
}
