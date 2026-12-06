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
export type T = ((s: string, vars?: Vars) => string) & { locale: Locale };

const fill = (s: string, vars: Vars) => {
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
};

// Messages built elsewhere (a worker, a parser) arrive already filled in, like
// "This PDF has 3 pages. …". Entries with {slots} double as patterns to read them back.
let patterns: { re: RegExp; slots: string[]; fr: string }[] | null = null;
function fromPattern(s: string) {
  patterns ??= Object.entries(FR)
    .filter(([en]) => /\{\w+\}/.test(en) && en.replace(/\{\w+\}/g, "").trim().length > 3)
    .map(([en, fr]) => {
      const slots: string[] = [];
      const src = en.split(/(\{\w+\})/).map((part) => {
        const m = /^\{(\w+)\}$/.exec(part);
        if (!m) return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        slots.push(m[1]);
        return "(.+?)";
      });
      return { re: new RegExp(`^${src.join("")}$`, "s"), slots, fr };
    });
  for (const p of patterns) {
    const m = p.re.exec(s);
    if (m) return fill(p.fr, Object.fromEntries(p.slots.map((k, i) => [k, FR[m[i + 1]] ?? m[i + 1]])));
  }
  return s;
}

export function translate(locale: Locale, s: string, vars?: Vars) {
  if (locale !== "fr") return vars ? fill(s, vars) : s;
  const fr = FR[s];
  if (fr !== undefined) return vars ? fill(fr, vars) : fr;
  return vars ? fill(s, vars) : fromPattern(s);
}

/** Marks copy kept in data (constants, the registry) so the key scanner finds it. */
export const msg = <S extends string>(s: S) => s;

export const makeT = (locale: Locale): T => Object.assign((s: string, vars?: Vars) => translate(locale, s, vars), { locale });

/** Numbers and dates in the reader's language. */
export const intlLocale = (locale: Locale) => (locale === "fr" ? "fr-FR" : "en-GB");

/** Registry entries with their visible text translated. Slugs and data stay as they are. */
export function trTool<X extends { name: string; short: string; about?: string; steps?: string[]; specs?: [string, string][]; faq?: { q: string; a: string }[]; continueIn?: { slug: string; label: string }[] }>(t: T, tool: X): X {
  return {
    ...tool,
    name: t(tool.name),
    short: t(tool.short),
    ...(tool.about !== undefined && { about: t(tool.about) }),
    ...(tool.steps && { steps: tool.steps.map((s) => t(s)) }),
    ...(tool.specs && { specs: tool.specs.map(([k, v]) => [t(k), t(v)] as [string, string]) }),
    ...(tool.faq && { faq: tool.faq.map((f) => ({ q: t(f.q), a: t(f.a) })) }),
    ...(tool.continueIn && { continueIn: tool.continueIn.map((c) => ({ ...c, label: t(c.label) })) }),
  };
}

export function trCat<X extends { name: string; title: string; description: string }>(t: T, c: X): X {
  return { ...c, name: t(c.name), title: t(c.title), description: t(c.description) };
}
