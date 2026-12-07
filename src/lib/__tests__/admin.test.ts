import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { decrypt, encrypt, makeSession, passwordMatches, sessionValid, SESSION_COOKIE } from "@/lib/server/crypto";
import { memoryStore, parisDay, setStore } from "@/lib/server/store";
import { forgetSettings, mailConfig } from "@/lib/server/settings";
import { deviceOf, isBot, statPath } from "@/lib/stats";
import { POST as hit } from "@/app/api/hit/route";
import { POST as login } from "@/app/api/admin/login/route";
import { GET as getSettings, PUT as putSettings } from "@/app/api/admin/settings/route";
import { GET as getStats } from "@/app/api/admin/stats/route";

const SECRET = "s".repeat(40);
const ORIGIN = "http://site.test";
const UA = "Mozilla/5.0 (Windows NT 10.0) Chrome/130";

function req(path: string, init: { method?: string; body?: unknown; cookie?: string; origin?: string | null; ip?: string; ua?: string } = {}) {
  const headers: Record<string, string> = { "user-agent": init.ua ?? UA, "x-forwarded-for": init.ip ?? "9.9.9.9" };
  if (init.origin !== null) headers.origin = init.origin ?? ORIGIN;
  if (init.cookie) headers.cookie = `${SESSION_COOKIE}=${init.cookie}`;
  return new NextRequest(ORIGIN + path, { method: init.method ?? "GET", headers, body: init.body === undefined ? undefined : typeof init.body === "string" ? init.body : JSON.stringify(init.body) });
}

beforeEach(() => {
  vi.stubEnv("ADMIN_PASSWORD", "correct horse");
  vi.stubEnv("ADMIN_SECRET", SECRET);
  vi.stubEnv("BREVO_API_KEY", "");
  vi.stubEnv("CONTACT_TO", "");
  vi.stubEnv("CONTACT_FROM", "");
  setStore(memoryStore());
  forgetSettings();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  setStore(null);
});

describe("sessions and encryption", () => {
  it("accepts its own session until it expires, and nothing forged", () => {
    const t = makeSession(1_000);
    expect(sessionValid(t, 2_000)).toBe(true);
    expect(sessionValid(t, 1_000 + 13 * 3600_000)).toBe(false);
    expect(sessionValid(t.replace(/.$/, (c) => (c === "A" ? "B" : "A")), 2_000)).toBe(false);
    expect(sessionValid("99999999999999.abc", 2_000)).toBe(false);
    expect(sessionValid(undefined)).toBe(false);
  });
  it("checks the password", () => {
    expect(passwordMatches("correct horse")).toBe(true);
    expect(passwordMatches("correct hors")).toBe(false);
  });
  it("encrypts so only the same ADMIN_SECRET reads it back", () => {
    const blob = encrypt("xkeysib-secret-value-123456");
    expect(blob).not.toContain("secret");
    expect(decrypt(blob)).toBe("xkeysib-secret-value-123456");
    vi.stubEnv("ADMIN_SECRET", "t".repeat(40));
    expect(decrypt(blob)).toBeNull();
  });
});

describe("what the counters count", () => {
  it("only real pages, in English form, with their language", () => {
    expect(statPath("/fr/tools/merge-pdf/")).toEqual({ path: "/tools/merge-pdf/", lang: "fr" });
    expect(statPath("/")).toEqual({ path: "/", lang: "en" });
    expect(statPath("/tools/nope/")).toBeNull();
    expect(statPath("/admin/")).toBeNull();
    expect(statPath("/offline/")).toBeNull();
  });
  it("sorts devices and skips bots", () => {
    expect(deviceOf("Mozilla/5.0 (iPhone) Mobile")).toBe("mobile");
    expect(deviceOf(UA)).toBe("desktop");
    expect(isBot("Googlebot/2.1")).toBe(true);
    expect(isBot(UA)).toBe(false);
  });
});

async function signIn() {
  const r = await login(req("/api/admin/login", { method: "POST", body: { password: "correct horse" } }));
  expect(r.status).toBe(204);
  return /tk-admin=([^;]+)/.exec(r.headers.get("set-cookie") ?? "")![1];
}

describe("/api/hit", () => {
  it("adds to today's counts and stores nothing else", async () => {
    expect((await hit(req("/api/hit", { method: "POST", body: { k: "view", p: "/fr/tools/merge-pdf/" } }))).status).toBe(204);
    await hit(req("/api/hit", { method: "POST", body: { k: "tool", s: "merge-pdf" } }));
    await hit(req("/api/hit", { method: "POST", body: { k: "tool", s: "../../etc" } }));
    await hit(req("/api/hit", { method: "POST", body: { k: "view", p: "/wp-admin/" } }));
    await hit(req("/api/hit", { method: "POST", body: { k: "view", p: "/" }, ua: "Googlebot/2.1" }));
    const cookie = await signIn();
    const stats = await (await getStats(req("/api/admin/stats?days=7", { cookie }))).json();
    expect(stats.totals).toEqual({ views: 1, toolUses: 1 });
    expect(stats.pages).toEqual([{ key: "/tools/merge-pdf/", count: 1 }]);
    expect(stats.lang).toEqual([{ key: "fr", count: 1 }]);
    expect(stats.device).toEqual([{ key: "desktop", count: 1 }]);
    // The country of 9.9.9.9 is counted; the address itself is never stored.
    expect(stats.country).toEqual([{ key: expect.stringMatching(/^[A-Z]{2}$/), count: 1 }]);
    expect(JSON.stringify(stats)).not.toContain("9.9.9.9");
    expect(stats.daily.at(-1).day).toBe(parisDay());
  });
  it("reads the country from a CDN header or the address, and counts the rest as unknown", async () => {
    const { countryOf } = await import("@/lib/server/geo");
    expect(await countryOf(new Headers({ "cf-ipcountry": "fr", "x-forwarded-for": "8.8.8.8" }))).toBe("FR");
    expect(await countryOf(new Headers({ "cf-ipcountry": "XX", "x-forwarded-for": "8.8.8.8" }))).toBe("US");
    expect(await countryOf(new Headers({ "x-forwarded-for": "10.0.0.1" }))).toBe("unknown");
    expect(await countryOf(new Headers({ "x-forwarded-for": "not an ip" }))).toBe("unknown");
    expect(await countryOf(new Headers())).toBe("unknown");
  });
  it("counts nothing once the owner switches it off", async () => {
    const cookie = await signIn();
    await putSettings(req("/api/admin/settings", { method: "PUT", cookie, body: { statsEnabled: false } }));
    await hit(req("/api/hit", { method: "POST", body: { k: "view", p: "/" } }));
    expect((await (await getStats(req("/api/admin/stats", { cookie }))).json()).totals.views).toBe(0);
  });
});

describe("admin API", () => {
  it("is closed until ADMIN_PASSWORD and ADMIN_SECRET are set", async () => {
    vi.stubEnv("ADMIN_SECRET", "short");
    expect((await getSettings(req("/api/admin/settings"))).status).toBe(503);
  });
  it("needs a session, a right password and the site's own origin", async () => {
    expect((await getSettings(req("/api/admin/settings"))).status).toBe(401);
    expect((await login(req("/api/admin/login", { method: "POST", body: { password: "nope" }, ip: "5.5.5.5" }))).status).toBe(401);
    expect((await login(req("/api/admin/login", { method: "POST", body: { password: "correct horse" }, origin: "https://evil.test" }))).status).toBe(403);
    const cookie = await signIn();
    expect((await getSettings(req("/api/admin/settings", { cookie }))).status).toBe(200);
    expect((await putSettings(req("/api/admin/settings", { method: "PUT", cookie, origin: null, body: {} }))).status).toBe(403);
  });
  it("locks sign-in after five wrong passwords", async () => {
    for (let i = 0; i < 5; i++) await login(req("/api/admin/login", { method: "POST", body: { password: "x" }, ip: "6.6.6.6" }));
    expect((await login(req("/api/admin/login", { method: "POST", body: { password: "correct horse" }, ip: "6.6.6.6" }))).status).toBe(429);
  });
  it("saves the Brevo settings encrypted, never returns the key, and the contact form uses them", async () => {
    const cookie = await signIn();
    const bad = await putSettings(req("/api/admin/settings", { method: "PUT", cookie, body: { contactTo: "nope", brevoKey: "short" } }));
    expect((await bad.json()).errors).toEqual({ contactTo: "invalid-address", brevoKey: "invalid-key" });
    const smtp = await putSettings(req("/api/admin/settings", { method: "PUT", cookie, body: { brevoKey: "xsmtpsib-0123456789abcdef0123456789-AbCdEf" } }));
    expect((await smtp.json()).errors).toEqual({ brevoKey: "smtp-key" });
    const key = "xkeysib-0123456789abcdef0123456789";
    const r = await putSettings(req("/api/admin/settings", { method: "PUT", cookie, body: { brevoKey: key, contactTo: "owner@example.com", contactFrom: "Atelino <hello@example.com>" } }));
    const text = await r.text();
    expect(text).not.toContain(key);
    expect(JSON.parse(text).brevoKey).toEqual({ source: "admin", hint: "xkeysib-…6789" });
    expect(await mailConfig()).toEqual({ key, to: { email: "owner@example.com" }, from: { name: "Atelino", email: "hello@example.com" } });
  });
});
