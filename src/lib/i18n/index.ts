// Languages. English lives at the unprefixed paths, French under /fr/.
// Strings are written in English in the code and looked up in the French
// dictionary (fr.ts) by their exact English text. A missing entry falls back
// to English; src/lib/__tests__/i18n.test.ts fails if any t("...") lacks one.
import { FR } from "./fr";

export const LOCALES = ["en", "fr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "tk-lang";
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", fr: "Français" };

export const isLocale = (x: unknown): x is Locale => typeof x === "string" && (LOCALES as readonly string[]).includes(x);

/** "/tools/merge-pdf/" -> "/fr/tools/merge-pdf/" for French; unchanged for English or non-local hrefs. */
export function withLocale(locale: Locale, href: string) {
  if (locale === DEFAULT_LOCALE || !href.startsWith("/") || href.startsWith("//")) return href;
  if (href === "/fr" || href.startsWith("/fr/") || href.startsWith("/fr?")) return href;
  return "/fr" + href;
}

/** "/fr/about/" -> { locale: "fr", path: "/about/" }. */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  if (pathname === "/fr" || pathname.startsWith("/fr/")) return { locale: "fr", path: pathname.slice(3) || "/" };
  // English pages are served from /en/... behind a rewrite, which the server can see.
  if (pathname === "/en" || pathname.startsWith("/en/")) return { locale: "en", path: pathname.slice(3) || "/" };
  return { locale: "en", path: pathname };
}

export type Vars = Record<string, string | number>;
export type T = (s: string, vars?: Vars) => string;

export function translate(locale: Locale, s: string, vars?: Vars) {
  let out = locale === "fr" ? (FR[s] ?? s) : s;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

export const makeT = (locale: Locale): T => (s, vars) => translate(locale, s, vars);

/** Numbers and dates in the reader's language. */
export const intlLocale = (locale: Locale) => (locale === "fr" ? "fr-FR" : "en-GB");
