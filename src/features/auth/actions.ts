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
import { signInSchema, signUpSchema } from "./schema";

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
