// Contact and tool-request form. Validates, drops bots, rate-limits per IP,
// and sends one email through Brevo's transactional API with the owner's own key
// (saved in the admin page, or set as environment variables).
// Nothing is stored.

import { mailConfig, sendBrevo } from "@/lib/server/settings";

const MAX_MESSAGE = 5000;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>(); // per server instance; good enough to start

function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Send the form as JSON." }, { status: 400 });
  }
  const email = String(body.email ?? "").trim();
  const name = String(body.name ?? "").trim().slice(0, 100);
  const kind = body.kind === "tool-request" ? "tool-request" : "contact";
  const message = String(body.message ?? "").trim();
  const hp = String(body.hp ?? "");

  // Bots fill the hidden field. Pretend it worked.
  if (hp) return new Response(null, { status: 204 });

  const errors: Record<string, string> = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) errors.email = "Enter an email address like name@example.com.";
  if (message.length < 5) errors.message = "Write a few words so we know what you need.";
  if (message.length > MAX_MESSAGE) errors.message = `Keep it under ${MAX_MESSAGE} characters.`;
  if (Object.keys(errors).length) return Response.json({ errors }, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (limited(ip)) return Response.json({ error: "Too many messages. Try again in a few minutes." }, { status: 429 });

  const cfg = await mailConfig();
  if (!cfg) return Response.json({ error: "The contact form isn't set up yet." }, { status: 503 });

  const failed = await sendBrevo(cfg, {
    replyTo: name ? { email, name } : { email },
    subject: `[Atelino] ${kind === "tool-request" ? "Tool request" : "Message"} from ${name || email}`,
    text: `${message}\n\n— ${name || "(no name)"} <${email}>`,
  });
  if (failed) {
    // Log the status and code for the owner; never the key or the visitor's message.
    console.error(`contact: Brevo answered ${failed}`);
    return Response.json({ error: "Sending failed. Try again later." }, { status: 502 });
  }
  return new Response(null, { status: 204 });
}
