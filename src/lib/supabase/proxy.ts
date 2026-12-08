import { isSupabaseConfigured } from "@/lib/env";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const isPublic = (pathname: string) =>
  pathname === "/" || pathname === "/illustrations" || pathname.startsWith("/auth/");

/** Sends a signed-out visitor to login, remembering where they were going. */
function toLogin(request: NextRequest) {
  const url = request.nextUrl.clone();
  const next = url.pathname + url.search;
  url.pathname = "/auth/login";
  url.search = "";
  url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

/**
 * Refreshes the session cookie and redirects signed-out visitors. This is a
 * convenience only: pages check the user again and RLS protects the data.
 */
export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!isSupabaseConfigured) {
    return isPublic(pathname) ? NextResponse.next() : toLogin(request);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Must run immediately after creating the client, or sessions drop randomly.
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims && !isPublic(pathname)) {
    const redirect = toLogin(request);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }
  return response;
}
