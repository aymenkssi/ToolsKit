// Read and change the site's settings. The Brevo key goes in, encrypted, and never comes back out.
import type { NextRequest } from "next/server";
import { parseAddress } from "@/lib/address";
import { guard, noStore } from "@/lib/server/admin";
import { decrypt, encrypt, secureCookies, SESSION_HOURS } from "@/lib/server/crypto";
import { forgetSettings, readSettings } from "@/lib/server/settings";
import { getStore } from "@/lib/server/store";

const hint = (key: string) => (key.length > 12 ? `${key.slice(0, 8)}…${key.slice(-4)}` : "…");

async function view() {
  const s = await readSettings(true);
  const saved = s.brevoKey ? decrypt(s.brevoKey) : null;
  const envKey = process.env.BREVO_API_KEY;
  return {
    storage: getStore().kind,
    contactTo: s.contactTo ?? "",
    contactFrom: s.contactFrom ?? "",
    envContactTo: process.env.CONTACT_TO ?? "",
    envContactFrom: process.env.CONTACT_FROM ?? "",
    brevoKey: saved ? { source: "admin", hint: hint(saved) } : s.brevoKey ? { source: "unreadable" } : envKey ? { source: "env", hint: hint(envKey) } : null,
    statsEnabled: s.statsEnabled !== false,
    updatedAt: s.updatedAt ?? null,
    security: { sessionHours: SESSION_HOURS, secureCookie: secureCookies() },
  };
}

export async function GET(req: NextRequest) {
  const denied = guard(req);
  if (denied) return denied;
  try {
    return Response.json(await view(), { headers: noStore });
  } catch {
    return Response.json({ error: "store-unavailable" }, { status: 503 });
  }
}

export async function PUT(req: NextRequest) {
  const denied = guard(req, { write: true });
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: "bad-request" }, { status: 400 });

  const current = await getStore().getSettings();
  const next = { ...current };
  const errors: Record<string, string> = {};
  for (const f of ["contactTo", "contactFrom"] as const) {
    if (typeof body[f] !== "string") continue;
    const v = (body[f] as string).trim();
    if (v && !parseAddress(v)) errors[f] = "invalid-address";
    else next[f] = v || undefined;
  }
  if (typeof body.brevoKey === "string") {
    const k = body.brevoKey.trim();
    // An SMTP key (xsmtpsib-…) only works with an SMTP client; the site calls Brevo's API.
    if (/^xsmtpsib-/i.test(k)) errors.brevoKey = "smtp-key";
    else if (k && (k.length < 20 || /\s/.test(k))) errors.brevoKey = "invalid-key";
    else next.brevoKey = k ? encrypt(k) : undefined;
  }
  if (typeof body.statsEnabled === "boolean") next.statsEnabled = body.statsEnabled;
  if (Object.keys(errors).length) return Response.json({ errors }, { status: 400 });

  next.updatedAt = new Date().toISOString();
  try {
    await getStore().saveSettings(next);
  } catch {
    return Response.json({ error: "store-unavailable" }, { status: 503 });
  }
  forgetSettings();
  return Response.json(await view(), { headers: noStore });
}
