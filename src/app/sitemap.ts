import type { MetadataRoute } from "next";
import { LOCALES } from "@/lib/i18n";
import { TOOLS, categoryHref, indexedCategories, toolHref } from "@/lib/registry";
import { absolute } from "@/lib/seo";

// Every page a search engine should list, in English and French, each entry naming
// its twin in the other language. Personal pages (recent, saved, settings), the
// admin, the design page and the offline page are left out and marked noindex.
// Dates are given only where the site knows them (each tool's updatedAt).
const PAGES = ["/", "/all-tools/", "/about/", "/contact/", "/privacy/", "/terms/", "/support/"];

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: { path: string; lastModified?: string; priority: number }[] = [
    ...PAGES.map((path) => ({ path, priority: path === "/" ? 1 : path === "/all-tools/" ? 0.8 : 0.3 })),
    ...indexedCategories().map((c) => ({ path: categoryHref(c.slug), priority: 0.7 })),
    ...TOOLS.map((t) => ({ path: toolHref(t.slug), lastModified: t.updatedAt, priority: 0.9 })),
  ];
  return entries.flatMap(({ path, lastModified, priority }) =>
    LOCALES.map((locale) => ({
      url: absolute(path, locale),
      ...(lastModified ? { lastModified } : {}),
      priority,
      alternates: { languages: { en: absolute(path, "en"), fr: absolute(path, "fr"), "x-default": absolute(path, "en") } },
    })),
  );
}
