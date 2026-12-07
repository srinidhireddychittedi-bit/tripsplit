import { PageContainer } from "@/components/page-container";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { NewTripForm } from "@/features/trips/new-trip-form";
import { requireUser } from "@/server/auth";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "New trip" };

export default async function NewTripPage() {
  const user = await requireUser("/trips/new");

  return (
    <PageContainer className="max-w-xl">
      <Card>
        <CardHeader>
          <h1 className="text-2xl font-bold text-primary">New trip</h1>
          <p className="text-sm text-muted-foreground">You will be its admin.</p>
        </CardHeader>
        <CardContent>
          {user.isDemo ? (
            <div className="grid gap-3">
              <p className="text-sm">Demo accounts cannot create trips.</p>
              <Button asChild variant="outline">
                <Link href="/dashboard">Back to the demo trip</Link>
              </Button>
            </div>
          ) : (
            <NewTripForm />
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
