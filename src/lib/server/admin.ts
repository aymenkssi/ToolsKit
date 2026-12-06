// Guards shared by the /api/admin routes.
import type { NextRequest } from "next/server";
import { adminConfigured, SESSION_COOKIE, sessionValid } from "./crypto";

/** Changes must come from this site's own pages (the session cookie is SameSite=Strict too). */
export function sameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  return !!origin && origin === req.nextUrl.origin;
}

/** A response to send back when the request isn't from a signed-in admin, or null to go on. */
export function guard(req: NextRequest, { write = false } = {}) {
  if (!adminConfigured()) return Response.json({ error: "not-configured" }, { status: 503 });
  if (write && !sameOrigin(req)) return Response.json({ error: "bad-origin" }, { status: 403 });
  if (!sessionValid(req.cookies.get(SESSION_COOKIE)?.value)) return Response.json({ error: "signed-out" }, { status: 401 });
  return null;
}

export const noStore = { "Cache-Control": "no-store" };
