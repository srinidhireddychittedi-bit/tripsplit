import { supabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** For Server Components and Server Actions. Create a new one per request. */
export async function createClient() {
  const cookieStore = await cookies();

  const { url, key } = supabaseEnv();
  return createServerClient<Database>(
    url,
    key,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Server Components cannot set cookies; the proxy refreshes them.
          }
        },
      },
    },
  );
}
