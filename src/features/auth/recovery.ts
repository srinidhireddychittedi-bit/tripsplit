import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/** How long after opening the link the new password may be set. */
const WINDOW_SECONDS = 60 * 60;

type Amr = { method?: string; timestamp?: number };

/**
 * True only for a session that a password-reset link just created, so an
 * ordinary signed-in session cannot change the password without the email.
 */
export function isRecoveryAmr(amr: unknown, now = Date.now() / 1000) {
  if (!Array.isArray(amr)) return false;
  return (amr as Amr[]).some(
    (a) =>
      (a.method === "recovery" || a.method === "otp") &&
      typeof a.timestamp === "number" &&
      now - a.timestamp < WINDOW_SECONDS,
  );
}

export async function getRecoveryUser() {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims || claims.is_anonymous || !isRecoveryAmr(claims.amr)) return null;
  return { email: claims.email || null };
}
