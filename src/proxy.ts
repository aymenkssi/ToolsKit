import { NextResponse, type NextRequest } from "next/server";
import { MISSING_PATH, isKnownPath } from "@/lib/paths";

// Unknown pages must answer 404, not a 200 page that says "not found" (search
// engines call that a soft 404). With partial prerendering, the dynamic routes
// /[category]/ and /tools/[slug]/ can start streaming a 200 before the page
// decides the slug is unknown, so the check happens here, before rendering.
export function proxy(request: NextRequest) {
  if (isKnownPath(request.nextUrl.pathname)) return NextResponse.next();
  return NextResponse.rewrite(new URL(MISSING_PATH, request.url));
}

export const config = {
  // Skip Next internals, the API and any path with a file extension.
  matcher: ["/((?!_next/|api/|.*\\.[a-zA-Z0-9]+$).*)"],
};
