// Admin sign-in with the single password set in ADMIN_PASSWORD.
import { NextResponse, type NextRequest } from "next/server";
import { adminConfigured, makeSession, passwordMatches, SESSION_COOKIE, SESSION_HOURS, sessionValid } from "@/lib/server/crypto";
import { sameOrigin } from "@/lib/server/admin";

const WINDOW_MS = 15 * 60_000;
const MAX_TRIES = 5;
const tries = new Map<string, number[]>();

/** Whether the admin page is switched on and this browser is signed in. Always 200, so the page can ask quietly. */
export async function GET(req: NextRequest) {
  const configured = adminConfigured();
  return Response.json(
    { configured, signedIn: configured && sessionValid(req.cookies.get(SESSION_COOKIE)?.value) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: NextRequest) {
  if (!adminConfigured()) return Response.json({ error: "not-configured" }, { status: 503 });
  if (!sameOrigin(req)) return Response.json({ error: "bad-origin" }, { status: 403 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const recent = (tries.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_TRIES) return Response.json({ error: "too-many" }, { status: 429 });

  const { password } = (await req.json().catch(() => ({}))) as { password?: unknown };
  // A short pause makes guessing slower without bothering the owner.
  await new Promise((r) => setTimeout(r, 400));
  if (typeof password !== "string" || !passwordMatches(password)) {
    recent.push(now);
    tries.set(ip, recent);
    return Response.json({ error: "wrong-password" }, { status: 401 });
  }
  tries.delete(ip);
  const res = new NextResponse(null, { status: 204 });
  res.cookies.set(SESSION_COOKIE, makeSession(), {
    httpOnly: true,
    sameSite: "strict",
    secure: req.nextUrl.protocol === "https:",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
  return res;
}
