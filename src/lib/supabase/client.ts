import type { Database } from "@/types/database";
import { createBrowserClient } from "@supabase/ssr";

/** For Client Components. Only the publishable key ever reaches the browser. */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
