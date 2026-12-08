import { supabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";
import { createBrowserClient } from "@supabase/ssr";

/** For Client Components. Only the publishable key ever reaches the browser. */
export function createClient() {
  const { url, key } = supabaseEnv();
  return createBrowserClient<Database>(url, key);
}
