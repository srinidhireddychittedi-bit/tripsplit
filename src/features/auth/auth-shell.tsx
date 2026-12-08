import { Logo } from "@/components/logo";
import { PageContainer } from "@/components/page-container";
import { Horizon } from "@/components/travel/horizon";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { ReactNode } from "react";

/** The centred card layout shared by the password pages. */
export function AuthShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col">
      <PageContainer className="flex max-w-sm flex-1 flex-col justify-center gap-6">
        <Logo />
        <Card>
          <CardHeader>
            <h1 className="text-primary">{title}</h1>
            {intro && <div className="text-sm text-muted-foreground">{intro}</div>}
          </CardHeader>
          <CardContent className="grid gap-4">{children}</CardContent>
        </Card>
      </PageContainer>
      <Horizon />
    </div>
  );
}
