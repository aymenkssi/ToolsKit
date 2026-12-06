// Admin sessions and the at-rest encryption of secrets saved from the admin page.
// Both hang off ADMIN_SECRET, a long random string the owner sets on the host.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "tk-admin";
export const SESSION_HOURS = 12;

function secret() {
  const s = process.env.ADMIN_SECRET ?? "";
  return s.length >= 32 ? s : null;
}

/** Behind Traefik the app itself speaks plain HTTP, so trust the public address instead of the request. */
export const secureCookies = () => (process.env.SITE_URL ?? "").startsWith("https://");

/** The admin page works only once both variables are set, and the secret is long enough. */
export function adminConfigured() {
  return !!process.env.ADMIN_PASSWORD && !!secret();
}

const sha = (s: string) => createHash("sha256").update(s).digest();
const b64 = (b: Buffer) => b.toString("base64url");

/** Constant-time password check. Hashing first makes the lengths equal. */
export function passwordMatches(given: string) {
  const want = process.env.ADMIN_PASSWORD;
  if (!want) return false;
  return timingSafeEqual(sha(given), sha(want));
}

function sign(payload: string) {
  return b64(createHmac("sha256", secret()!).update(payload).digest());
}

export function makeSession(now = Date.now()) {
  const exp = String(now + SESSION_HOURS * 3600_000);
  return `${exp}.${sign(exp)}`;
}

export function sessionValid(token: string | undefined, now = Date.now()) {
  if (!token || !secret()) return false;
  const [exp, mac] = token.split(".");
  if (!exp || !mac || !/^\d+$/.test(exp) || Number(exp) < now) return false;
  const a = Buffer.from(mac), b = Buffer.from(sign(exp));
  return a.length === b.length && timingSafeEqual(a, b);
}

// AES-256-GCM with a key derived from ADMIN_SECRET. Stored as iv.tag.data (base64url).
const encKey = () => sha("atelino:settings:" + secret()!);

export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", encKey(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), data].map(b64).join(".");
}

/** Null when the value can't be read, for example after ADMIN_SECRET changed. */
export function decrypt(blob: string) {
  try {
    const [iv, tag, data] = blob.split(".").map((p) => Buffer.from(p, "base64url"));
    const d = createDecipheriv("aes-256-gcm", encKey(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
