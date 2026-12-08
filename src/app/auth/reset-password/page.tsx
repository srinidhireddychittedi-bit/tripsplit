import { buttonVariants } from "@/components/ui/button";
import { AuthShell } from "@/features/auth/auth-shell";
import { getRecoveryUser } from "@/features/auth/recovery";
import { ResetPasswordForm } from "@/features/auth/reset-password-form";
import Link from "next/link";

export const metadata = { title: "Choose a new password" };

export default async function Page() {
  const user = await getRecoveryUser();
  if (!user) {
    return (
      <AuthShell
        title="Link expired"
        intro="This page only works straight after opening a reset link from your email. The link may have expired or already been used."
      >
        <Link href="/auth/forgot-password" className={buttonVariants()}>
          Send a new link
        </Link>
      </AuthShell>
    );
  }
  return (
    <AuthShell
      title="Choose a new password"
      intro={user.email ? <>For <span className="font-medium text-foreground">{user.email}</span>. You will sign in again afterwards.</> : undefined}
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}
