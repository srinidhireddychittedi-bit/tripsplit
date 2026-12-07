import { AuthPage } from "@/features/auth/auth-page";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return <AuthPage mode="sign-up" next={(await searchParams).next} />;
}
