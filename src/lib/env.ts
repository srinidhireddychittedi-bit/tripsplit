// Public Supabase settings (see .env.example). Each variable is read by its
// literal name so Next.js can inline it into the browser bundle.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** False until the two public Supabase variables are set. */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

/**
 * The URL and publishable key for a Supabase client. Throws a clear message
 * instead of letting the client fail later with an opaque one.
 */
export function supabaseEnv(): { url: string; key: string } {
  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      "Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }
  return { url: supabaseUrl, key: supabaseKey };
}
