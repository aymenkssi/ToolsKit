// The site's mail settings: what the owner saved in the admin page, or else the
// environment variables. Read on each contact message, cached for a minute.
import { parseAddress } from "@/lib/address";
import { decrypt } from "./crypto";
import { getStore, type Settings } from "./store";

let cache: { at: number; s: Settings } | null = null;

export async function readSettings(fresh = false): Promise<Settings> {
  if (!fresh && cache && Date.now() - cache.at < 60_000) return cache.s;
  let s: Settings = {};
  try {
    s = await getStore().getSettings();
  } catch (e) {
    console.error("settings: store unavailable", (e as Error).message);
  }
  cache = { at: Date.now(), s };
  return s;
}

export function forgetSettings() {
  cache = null;
}

export type MailConfig = { key: string; to: { email: string; name?: string }; from: { email: string; name?: string } };

export async function mailConfig(): Promise<MailConfig | null> {
  const s = await readSettings();
  const key = (s.brevoKey && decrypt(s.brevoKey)) || process.env.BREVO_API_KEY;
  const to = parseAddress(s.contactTo || process.env.CONTACT_TO);
  const from = parseAddress(s.contactFrom || process.env.CONTACT_FROM);
  return key && to && from ? { key, to, from } : null;
}

/** Stats are on unless the owner switched them off. */
export async function statsEnabled() {
  return (await readSettings()).statsEnabled !== false;
}

/** One transactional email through Brevo. Returns null on success, or Brevo's error code. */
export async function sendBrevo(cfg: MailConfig, mail: { subject: string; text: string; replyTo?: { email: string; name?: string } }) {
  // https://developers.brevo.com/reference/sendtransacemail
  // The sender must be a sender or domain verified in the Brevo account.
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": cfg.key, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: cfg.from,
      to: [cfg.to],
      ...(mail.replyTo && { replyTo: mail.replyTo }),
      subject: mail.subject,
      textContent: mail.text,
    }),
  });
  if (res.ok) return null;
  // Brevo explains failures (unverified sender, bad key) in a { code, message } body.
  const detail = (await res.json().catch(() => null)) as { code?: string; message?: string } | null;
  // Brevo blocks API calls from servers whose IP isn't on the account's allowed list.
  const text = detail?.message ?? "";
  const why =
    res.status === 401 && /\bIP\b/i.test(text) ? "blocked-ip"
    : res.status === 401 && /key not found/i.test(text) ? "unknown-key"
    : detail?.code;
  return `${res.status}${why ? ` (${why})` : ""}`;
}
