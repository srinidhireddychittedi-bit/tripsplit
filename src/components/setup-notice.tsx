import { isSupabaseConfigured } from "@/lib/env";

export function SetupNotice() {
  if (isSupabaseConfigured) return null;
  return (
    <p
      role="status"
      className="rounded-md border border-coral/40 bg-coral/10 p-3 text-sm"
    >
      Sign-in is unavailable: the server has no Supabase settings yet.
    </p>
  );
}
