// Sends one email to the contact address with the current settings, so the owner can check Brevo.
import type { NextRequest } from "next/server";
import { guard } from "@/lib/server/admin";
import { mailConfig, sendBrevo } from "@/lib/server/settings";

export async function POST(req: NextRequest) {
  const denied = guard(req, { write: true });
  if (denied) return denied;
  const cfg = await mailConfig();
  if (!cfg) return Response.json({ error: "incomplete" }, { status: 400 });
  const failed = await sendBrevo(cfg, {
    subject: "[Atelino] Test email from the admin page",
    text: "If you can read this, the contact form can reach you.\n\nSi vous lisez ceci, le formulaire de contact peut vous joindre.",
  });
  if (failed) return Response.json({ error: "brevo", detail: failed }, { status: 502 });
  return Response.json({ sentTo: cfg.to.email });
}
