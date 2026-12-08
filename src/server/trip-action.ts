import type { ActionState } from "@/components/action-form";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/server/auth";
import { logEvent } from "@/server/log";
import { revalidatePath } from "next/cache";
import type { z } from "zod";

export type Client = Awaited<ReturnType<typeof createClient>>;
type Result = { data: unknown; error: { message: string } | null };

/**
 * Validates a trip form, makes one database call and refreshes the trip. The
 * database decides who is allowed; this only reports its answer.
 */
export async function runTripAction<T extends { tripId: string }>({
  schema,
  form,
  call,
  success,
  errorMessage,
}: {
  schema: z.ZodType<T>;
  form: FormData;
  call: (supabase: Client, input: T) => PromiseLike<Result>;
  success: (data: unknown) => string;
  errorMessage: (code: string) => string;
}): Promise<ActionState> {
  await requireUser();
  const input = schema.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: input.error.issues[0].message };

  const { data, error } = await call(await createClient(), input.data);
  // Refresh even after a failure, so a conflict shows the latest data.
  revalidatePath(`/trips/${input.data.tripId}`, "layout");
  revalidatePath("/dashboard");
  if (error) logEvent("trip_action_failed", { code: error.message.slice(0, 60) });
  return error ? { error: errorMessage(error.message) } : { message: success(data) };
}
