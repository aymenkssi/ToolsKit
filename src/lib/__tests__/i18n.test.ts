import { describe, expect, it } from "vitest";
import { CATEGORIES, TOOLS } from "../registry";
import { FR } from "../i18n/fr";
import { splitLocale, translate, withLocale } from "../i18n";
import { locateJsonError } from "../json-locate";
import { parseRanges } from "../pages";
import { sourceKeys } from "../../../scripts/i18n-keys.mjs";

const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe("French dictionary", () => {
  it("covers every t(\"…\") / tr(\"…\") / msg(\"…\") string in src", () => {
    const missing = [...(sourceKeys("src") as Set<string>)].filter((k) => !(k in FR));
    expect(missing).toEqual([]);
  });

  it("covers every registry string", () => {
    const keys = new Set<string>();
    for (const c of CATEGORIES) [c.name, c.title, c.description, c.seo?.title, c.seo?.description].forEach((s) => s && keys.add(s));
    for (const t of TOOLS) {
      [t.name, t.short, t.about, ...t.steps, t.seo?.title, t.seo?.description, t.guide?.title].forEach((s) => s && keys.add(s));
      t.guide?.sections.forEach((g) => { keys.add(g.heading); keys.add(g.text); });
      t.specs.forEach(([k, v]) => { keys.add(k); keys.add(v); });
      t.faq.forEach((f) => { keys.add(f.q); keys.add(f.a); });
      t.continueIn.forEach((c) => keys.add(c.label));
    }
    expect([...keys].filter((k) => !(k in FR))).toEqual([]);
  });

  it("keeps the same {slots} as the English", () => {
    const bad = Object.entries(FR).filter(([en, fr]) => slots(en).join() !== slots(fr).join());
    expect(bad).toEqual([]);
  });
});

describe("translate", () => {
  it("fills slots and falls back to English", () => {
    expect(translate("fr", "{n} files", { n: 3 })).toBe("3 fichiers");
    expect(translate("en", "{n} files", { n: 3 })).toBe("3 files");
    expect(translate("fr", "Not a known string")).toBe("Not a known string");
  });

  it("reads back messages built elsewhere", () => {
    const plan = parseRanges("1-9", 3);
    expect(plan.ok).toBe(false);
    if (!plan.ok) expect(translate("fr", plan.message)).toBe("Ce PDF compte 3 pages. « 1-9 » dépasse la fin.");
    const err = locateJsonError("[1,");
    expect(err && translate("fr", err.message)).toBe("Une valeur était attendue, mais on trouve la fin du texte");
  });
});

describe("locale paths", () => {
  it("prefixes French links only", () => {
    expect(withLocale("fr", "/tools/merge-pdf/")).toBe("/fr/tools/merge-pdf/");
    expect(withLocale("fr", "/fr/about/")).toBe("/fr/about/");
    expect(withLocale("en", "/about/")).toBe("/about/");
    expect(withLocale("fr", "https://example.com/")).toBe("https://example.com/");
  });
  it("splits the prefix off", () => {
    expect(splitLocale("/fr/about/")).toEqual({ locale: "fr", path: "/about/" });
    expect(splitLocale("/fr")).toEqual({ locale: "fr", path: "/" });
    expect(splitLocale("/en/about/")).toEqual({ locale: "en", path: "/about/" });
    expect(splitLocale("/about/")).toEqual({ locale: "en", path: "/about/" });
  });
});
