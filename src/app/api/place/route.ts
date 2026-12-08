import { searchPlaces } from "@/features/map/lookup";
import { getUser } from "@/server/auth";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

const name = z.string().trim().min(1).max(120);

/**
 * Matches for one stop name, for the map. Called by the browser after the page
 * has loaded, so a slow lookup never holds up the page. Signed-in people only,
 * so this is not an open relay to the lookup service.
 */
export async function GET(request: NextRequest) {
  if (!(await getUser())) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }
  const query = name.safeParse(request.nextUrl.searchParams.get("q"));
  if (!query.success) {
    return NextResponse.json({ error: "A place name is needed." }, { status: 400 });
  }
  const places = await searchPlaces(query.data);
  return NextResponse.json(
    { places },
    // Kept by this browser only; a failed lookup is never kept.
    { headers: { "Cache-Control": places ? "private, max-age=86400" : "no-store" } },
  );
}
