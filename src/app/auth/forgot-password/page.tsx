import { AuthShell } from "@/features/auth/auth-shell";
import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";
import Link from "next/link";

export const metadata = { title: "Reset your password" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ link?: string }>;
}) {
  const expired = (await searchParams).link === "expired";
  return (
    <AuthShell
      title="Reset your password"
      intro="Enter the email you sign in with and we will send you a link to choose a new password."
    >
      {expired && (
        <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
          That reset link has expired or was already used. Ask for a new one below.
        </p>
      )}
      <ForgotPasswordForm />
      <p className="text-center text-sm">
        <Link href="/auth/login" className="font-medium text-primary underline underline-offset-4">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}
