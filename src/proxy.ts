import { NextResponse, type NextRequest } from "next/server";
import { TOOLS } from "@/lib/registry";

// Unknown tool slugs must answer 404, not a 200 page that says "not found"
// (search engines treat that as a soft 404). Partial prerendering sends the
// tool page shell before the slug is checked, so the check happens here.
const SLUGS = new Set(TOOLS.map((t) => t.slug));

export function proxy(request: NextRequest) {
  const slug = request.nextUrl.pathname.split("/")[2];
  if (slug && !SLUGS.has(slug)) {
    // Any unknown top-level path renders the app's not-found page with a 404 status.
    return NextResponse.rewrite(new URL("/__missing__/", request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/tools/:slug/"] };
