import { safeRedirectPath } from "@/lib/safe-redirect";
import { createClient } from "@/lib/supabase/server";
import { type EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { type NextRequest } from "next/server";

const RESET_PAGE = "/auth/reset-password";

/**
 * Where email links land. Supports both link styles Supabase can send:
 * `token_hash` + `type` (custom email template, works on any device) and
 * `code` (the default template with PKCE, works in the browser that asked).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = safeRedirectPath(searchParams.get("next"));
  const recovering = type === "recovery" || next === RESET_PAGE;

  // Supabase reports a used or expired link with error parameters.
  const failed = (message: string) =>
    recovering
      ? redirect("/auth/forgot-password?link=expired")
      : redirect(`/auth/error?error=${encodeURIComponent(message)}`);

  if (searchParams.get("error_code") || searchParams.get("error")) {
    failed(searchParams.get("error_description") ?? "This link is not valid.");
  }

  const supabase = await createClient();
  if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });
    if (error) failed(error.message);
    redirect(type === "recovery" ? RESET_PAGE : next);
  }
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) failed(error.message);
    redirect(next);
  }

  failed("No token hash or type");
}
