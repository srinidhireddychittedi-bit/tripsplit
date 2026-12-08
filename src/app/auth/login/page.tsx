import { AuthPage } from "@/features/auth/auth-page";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; reset?: string }>;
}) {
  const { next, reset } = await searchParams;
  return (
    <AuthPage
      mode="sign-in"
      next={next}
      notice={reset === "done" ? "Your password has been changed. Sign in with the new one." : undefined}
    />
  );
}
