import { AppNav } from "@/components/app-nav";
import { Logo } from "@/components/logo";
import { SubmitButton } from "@/components/submit-button";
import { signOut } from "@/features/auth/actions";
import { requireUser } from "@/server/auth";
import { LogOut } from "lucide-react";
import Link from "next/link";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  return (
    <div className="min-h-svh pb-20 sm:pb-0">
      <header className="border-b border-white/70 bg-card/90">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo href="/dashboard" />
          <div className="flex items-center gap-2">
            <AppNav />
            <form action={signOut}>
              <SubmitButton variant="ghost" size="sm" pendingLabel="Signing out…">
                <LogOut aria-hidden /> Sign out
              </SubmitButton>
            </form>
          </div>
        </div>
      </header>
      {user.isDemo && (
        <p className="bg-coral/10 px-4 py-2 text-center text-sm">
          You are in a private demo.{" "}
          <Link href="/auth/sign-up" className="font-medium underline">
            Create an account
          </Link>{" "}
          to plan real trips.
        </p>
      )}
      {children}
    </div>
  );
}

// Always per-request, even when built without Supabase variables.
export const dynamic = "force-dynamic";
