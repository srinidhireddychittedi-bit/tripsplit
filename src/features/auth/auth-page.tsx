import { Logo } from "@/components/logo";
import { PageContainer } from "@/components/page-container";
import { SetupNotice } from "@/components/setup-notice";
import { Horizon } from "@/components/travel/horizon";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { getUser } from "@/server/auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "./auth-form";
import { DemoButton } from "./demo-button";

export async function AuthPage({
  mode,
  next: requested,
  notice,
}: {
  mode: "sign-in" | "sign-up";
  next?: string | string[];
  notice?: string;
}) {
  const path = safeRedirectPath(typeof requested === "string" ? requested : null);
  const next = path === "/" ? "/dashboard" : path;
  const user = await getUser();
  if (user && !user.isDemo) redirect(next);

  const isSignUp = mode === "sign-up";
  const other = isSignUp ? "/auth/login" : "/auth/sign-up";
  const joining = next.startsWith("/join/");

  return (
    <div className="flex min-h-svh flex-col">
    <PageContainer className="flex max-w-sm flex-1 flex-col justify-center gap-6">
      <Logo />
      <SetupNotice />
      <Card>
        <CardHeader>
          <h1 className="text-primary">
            {isSignUp ? "Create your account" : "Welcome back"}
          </h1>
          {joining && (
            <p className="text-sm text-muted-foreground">
              {isSignUp ? "Sign up" : "Sign in"} to see your trip invitation.
            </p>
          )}
        </CardHeader>
        <CardContent className="grid gap-4">
          {notice && (
            <p role="status" className="rounded-xl bg-primary/10 p-3 text-sm text-primary">
              {notice}
            </p>
          )}
          <AuthForm mode={mode} next={next} />
          <p className="text-center text-sm">
            {isSignUp ? "Already have an account? " : "New to TripSplit? "}
            <Link
              href={`${other}?next=${encodeURIComponent(next)}`}
              className="font-medium text-primary underline underline-offset-4"
            >
              {isSignUp ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </CardContent>
      </Card>
      {!joining && <DemoButton variant="outline" className="w-full" />}
    </PageContainer>
    <Horizon />
    </div>
  );
}
