"use server";

import { isSupabaseConfigured } from "@/lib/env";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/server/auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { enrichDemoTrip } from "@/features/demo/enrich";
import { logEvent } from "@/server/log";
import { authErrorMessage } from "./errors";
import {
  forgotPasswordSchema,
  newPasswordSchema,
  signInSchema,
  signUpSchema,
} from "./schema";
import { headers } from "next/headers";
import { getRecoveryUser } from "./recovery";

export type FormState = {
  error?: string;
  notice?: string;
  values?: { email?: string; displayName?: string };
};

const NOT_CONFIGURED = "The server is not connected to its database yet.";

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

const destination = (form: FormData) => {
  const next = safeRedirectPath(text(form, "next") || null);
  return next === "/" ? "/dashboard" : next;
};

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const values = { email: text(form, "email") };
  if (!isSupabaseConfigured) return { error: NOT_CONFIGURED, values };

  const input = signInSchema.safeParse({
    ...values,
    password: text(form, "password"),
  });
  if (!input.success) return { error: input.error.issues[0].message, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(input.data);
  if (error) return { error: authErrorMessage(error), values };

  revalidatePath("/", "layout");
  redirect(destination(form));
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const values = {
    email: text(form, "email"),
    displayName: text(form, "displayName"),
  };
  if (!isSupabaseConfigured) return { error: NOT_CONFIGURED, values };

  const input = signUpSchema.safeParse({
    ...values,
    password: text(form, "password"),
  });
  if (!input.success) return { error: input.error.issues[0].message, values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: input.data.email,
    password: input.data.password,
    options: { data: { display_name: input.data.displayName } },
  });
  if (error) return { error: authErrorMessage(error), values };
  // No session means email confirmation is switched on in Supabase.
  if (!data.session) {
    return { notice: "Check your email to confirm your account, then sign in." };
  }

  revalidatePath("/", "layout");
  redirect(destination(form));
}

export async function signOut(form: FormData) {
  if (isSupabaseConfigured) {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: "local" });
  }
  revalidatePath("/", "layout");
  redirect(safeRedirectPath(text(form, "next") || null));
}

/** Same answer whether or not the address has an account. */
const RESET_SENT =
  "If that email has a TripSplit account, a reset link is on its way. It works once, for one hour.";

export async function requestPasswordReset(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const values = { email: text(form, "email") };
  if (!isSupabaseConfigured) return { error: NOT_CONFIGURED, values };

  const input = forgotPasswordSchema.safeParse(values);
  if (!input.success) return { error: input.error.issues[0].message, values };

  // Supabase only follows redirect URLs on its allow list, so a forged Origin
  // header cannot send the link anywhere else.
  const head = await headers();
  const origin = head.get("origin") ?? `https://${head.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(input.data.email, {
    redirectTo: `${origin}/auth/confirm?next=/auth/reset-password`,
  });
  // Only rate limits are worth telling; anything else would hint whether the
  // address is registered, so the visitor sees the same message.
  if (error?.code?.startsWith("over_")) return { error: authErrorMessage(error), values };
  if (error) logEvent("password_reset_request_failed", { code: error.code ?? "unknown" });
  return { notice: RESET_SENT };
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: NOT_CONFIGURED };
  if (!(await getRecoveryUser())) {
    return { error: "This reset link has expired. Ask for a new one." };
  }

  const input = newPasswordSchema.safeParse({
    password: text(form, "password"),
    confirm: text(form, "confirm"),
  });
  if (!input.success) return { error: input.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: input.data.password });
  if (error) return { error: authErrorMessage(error) };

  // Ends every session, including any an attacker might hold, then asks the
  // owner to sign in with the new password.
  await supabase.auth.signOut({ scope: "global" });
  revalidatePath("/", "layout");
  redirect("/auth/login?reset=done");
}

/**
 * Gives each visitor a throwaway anonymous account with a private sample trip,
 * so there is no shared demo password anywhere.
 */
export async function startDemo(): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: NOT_CONFIGURED };

  const user = await getUser();
  if (user && !user.isDemo) redirect("/dashboard");

  const supabase = await createClient();
  if (!user) {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) return { error: authErrorMessage(error) };
  }
  const { data: tripId, error } = await supabase.rpc("create_demo_trip");
  if (!error && tripId) {
    try {
      await enrichDemoTrip(supabase, tripId);
    } catch (e) {
      logEvent("demo_enrich_failed", { message: e instanceof Error ? e.message : "unknown" });
    }
  }
  if (error) return { error: "Could not prepare the demo trip. Please retry." };

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

/** Starts the sample trip from scratch: a new anonymous visitor, a new trip. */
export async function restartDemo(): Promise<void> {
  const user = await getUser();
  if (!user?.isDemo) redirect("/dashboard");
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  await startDemo();
}
