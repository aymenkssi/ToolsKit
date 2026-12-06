// What the anonymous counters may count. Shared by the beacon in the browser
// and /api/hit, so only real pages and real tools ever become counter names.
import { splitLocale } from "./i18n";
import { isKnownPath } from "./paths";
import { TOOLS } from "./registry";

const NOT_COUNTED = new Set(["/offline/", "/design-system/", "/admin/"]);
const TOOL_SLUGS = new Set(TOOLS.map((t) => t.slug));

/** The English path to count a page view under, or null for pages we don't count. */
export function statPath(pathname: string) {
  const { locale, path } = splitLocale(pathname);
  const p = path.endsWith("/") ? path : path + "/";
  if (!isKnownPath(p) || NOT_COUNTED.has(p)) return null;
  return { path: p, lang: locale };
}

export const isToolSlug = (s: unknown): s is string => typeof s === "string" && TOOL_SLUGS.has(s);

export function deviceOf(userAgent: string | null) {
  const ua = userAgent ?? "";
  if (/iPad|Tablet/i.test(ua)) return "tablet";
  if (/Mobi|Android|iPhone/i.test(ua)) return "mobile";
  return "desktop";
}

export const isBot = (userAgent: string | null) => !userAgent || /bot|crawl|spider|slurp|headless|lighthouse|preview|fetch|curl|wget|python/i.test(userAgent);
