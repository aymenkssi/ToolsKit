import type { Metadata } from "next";
import { getLocale, getT } from "@/lib/i18n/server";
import { withLocale, type Locale } from "@/lib/i18n";

/** Public address of the site, without a trailing slash. Read at build time for static pages. */
export function siteUrl() {
  return (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
}

/** Absolute URL of an English path in the given language. */
export function absolute(path: string, locale: Locale = "en") {
  return siteUrl() + withLocale(locale, path);
}

const OG_LOCALE: Record<Locale, string> = { en: "en_GB", fr: "fr_FR" };

type PageMetaInput = {
  /** Already translated. Gets " · Atelino" from the layout template unless absoluteTitle. */
  title?: string;
  absoluteTitle?: boolean;
  /** Already translated; 110 to 160 characters reads best in search results. */
  description: string;
  /** English path of the page, e.g. "/tools/merge-pdf/". */
  path: string;
  /** Pages with nothing for a search engine (personal lists, settings). */
  noindex?: boolean;
};

/**
 * Title, description, canonical and hreflang links, and the social preview for one
 * page. Social tags are set in full here because Next replaces, not merges, a
 * layout's openGraph object when a page sets its own.
 */
export async function pageMeta({ title, absoluteTitle, description, path, noindex }: PageMetaInput): Promise<Metadata> {
  const locale = await getLocale();
  const tr = await getT();
  const canonical = withLocale(locale, path);
  // A title that already names the site doesn't get " · Atelino" a second time.
  if (title && /\bAtelino\b/.test(title)) absoluteTitle = true;
  const shareTitle = title ? (absoluteTitle ? title : `${title} · Atelino`) : "Atelino";
  const image = { url: "/og.png", width: 1200, height: 630, alt: tr("Atelino: free file tools that run on your device") };
  return {
    ...(title ? { title: absoluteTitle ? { absolute: title } : title } : {}),
    description,
    alternates: {
      canonical,
      languages: { en: path, fr: withLocale("fr", path), "x-default": path },
    },
    openGraph: {
      title: shareTitle,
      description,
      url: canonical,
      siteName: "Atelino",
      type: "website",
      locale: OG_LOCALE[locale],
      alternateLocale: [OG_LOCALE[locale === "fr" ? "en" : "fr"]],
      images: [image],
    },
    twitter: { card: "summary_large_image", title: shareTitle, description, images: [image.url] },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

type Crumb = { name: string; path: string };

/** schema.org BreadcrumbList for a trail of English paths, in the page's language. */
export function breadcrumbLd(locale: Locale, crumbs: Crumb[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: absolute(c.path, locale) })),
  };
}

/**
 * Structured data for search engines. Only describes what the page shows: no
 * ratings or review counts, because Atelino has none to show.
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  const graph = Array.isArray(data) ? { "@context": "https://schema.org", "@graph": data } : { "@context": "https://schema.org", ...data };
  // "<" is escaped so a value can never close the script element.
  const json = JSON.stringify(graph).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
