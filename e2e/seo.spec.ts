import { expect, test } from "@playwright/test";

// Search engines read the HTML before any script runs, so these tests read raw responses.
const pathOf = (url: string) => new URL(url).pathname;

async function head(request: import("@playwright/test").APIRequestContext, path: string) {
  const res = await request.get(path);
  const html = await res.text();
  const decode = (s: string) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
  const pick = (re: RegExp) => { const v = html.match(re)?.[1]; return v === undefined ? v : decode(v); };
  return {
    status: res.status(),
    html,
    title: pick(/<title>([^<]*)<\/title>/),
    description: pick(/<meta name="description" content="([^"]*)"/),
    canonical: pick(/<link rel="canonical" href="([^"]*)"/),
    robots: pick(/<meta name="robots" content="([^"]*)"/),
    hreflang: [...html.matchAll(/<link rel="alternate" hrefLang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], pathOf(m[2])]),
    ogTitle: pick(/<meta property="og:title" content="([^"]*)"/),
    ogUrl: pick(/<meta property="og:url" content="([^"]*)"/),
    jsonLd: [...html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map((m) => JSON.parse(m[1])),
  };
}

test.describe("SEO", () => {
  test("SEO-1 sitemap lists every public page in both languages, each answering 200", async ({ request }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.status()).toBe(200);
    const xml = await res.text();
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => pathOf(m[1]));
    expect(urls).toContain("/");
    expect(urls).toContain("/fr/");
    expect(urls).toContain("/tools/merge-pdf/");
    expect(urls).toContain("/fr/tools/merge-pdf/");
    expect(urls).toContain("/pdf/");
    for (const hidden of ["/admin/", "/settings/", "/recent/", "/favorites/", "/design-system/", "/offline/"]) expect(urls).not.toContain(hidden);
    expect(new Set(urls).size).toBe(urls.length);
    expect(xml).toContain('hreflang="fr"');
    for (const u of urls) {
      const r = await request.get(u, { maxRedirects: 0 });
      expect(r.status(), u).toBe(200);
    }
  });

  test("SEO-2 robots.txt points at the sitemap and keeps crawlers out of the admin", async ({ request }) => {
    const txt = await (await request.get("/robots.txt")).text();
    expect(txt).toContain("Disallow: /admin/");
    expect(txt).toContain("Disallow: /api/");
    expect(txt).toMatch(/Sitemap: \S+\/sitemap\.xml/);
  });

  for (const [path, lang] of [["/tools/merge-pdf/", "en"], ["/fr/tools/merge-pdf/", "fr"]] as const) {
    test(`SEO-3 tool page ${lang}: title, description, canonical, hreflang, social tags, JSON-LD`, async ({ request }) => {
      const h = await head(request, path);
      expect(h.title).toBe(lang === "en" ? "Merge PDF files online free: combine PDFs into one · Atelino" : "Fusionner des PDF gratuitement : tout en un fichier · Atelino");
      expect(h.description!.length).toBeGreaterThanOrEqual(100);
      expect(h.description!.length).toBeLessThanOrEqual(160);
      expect(pathOf(h.canonical!)).toBe(path);
      expect(h.hreflang).toEqual([["en", "/tools/merge-pdf/"], ["fr", "/fr/tools/merge-pdf/"], ["x-default", "/tools/merge-pdf/"]]);
      expect(h.ogTitle).toBe(h.title);
      expect(pathOf(h.ogUrl!)).toBe(path);
      expect(h.robots).toBeUndefined();
      const graph = h.jsonLd[0]["@graph"];
      const types = graph.map((n: { "@type": string }) => n["@type"]);
      expect(types).toEqual(["WebApplication", "BreadcrumbList", "FAQPage"]);
      expect(graph[0].offers.price).toBe("0");
      expect(graph[0].inLanguage).toBe(lang);
      expect(JSON.stringify(graph)).not.toContain("aggregateRating");
      expect(graph[1].itemListElement.map((i: { item: string }) => pathOf(i.item))).toEqual(
        lang === "en" ? ["/", "/pdf/", "/tools/merge-pdf/"] : ["/fr/", "/fr/pdf/", "/fr/tools/merge-pdf/"],
      );
    });
  }

  test("SEO-4 every indexable page has its own title and a 90-160 character description", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => pathOf(m[1]));
    const titles = new Map<string, string>();
    const descriptions = new Map<string, string>();
    for (const u of urls) {
      const h = await head(request, u);
      expect(h.robots, u).toBeUndefined();
      expect(h.html.match(/<h1[\s>]/g)?.length, `${u} h1`).toBe(1);
      expect(h.description!.length, `${u} description`).toBeLessThanOrEqual(160);
      expect(h.description!.length, `${u} description`).toBeGreaterThanOrEqual(90);
      expect(titles.has(h.title!), `${u} title repeats ${titles.get(h.title!)}`).toBe(false);
      expect(descriptions.has(h.description!), `${u} description repeats ${descriptions.get(h.description!)}`).toBe(false);
      titles.set(h.title!, u);
      descriptions.set(h.description!, u);
    }
  });

  test("SEO-5 personal pages and the 404 are kept out of search results", async ({ request, page }) => {
    for (const p of ["/settings/", "/recent/", "/favorites/", "/fr/settings/"]) {
      expect((await head(request, p)).robots, p).toBe("noindex, follow");
    }
    // A hub with a single tool stays reachable but out of the index and the sitemap.
    expect((await head(request, "/utilities/")).robots).toBe("noindex, follow");
    expect((await head(request, "/pdf/")).robots).toBeUndefined();
    const xml = await (await request.get("/sitemap.xml")).text();
    expect(xml).not.toContain("/utilities/</loc>");
    const manifest = await request.get("/manifest.webmanifest");
    expect(manifest.headers()["x-robots-tag"]).toBe("noindex");
    const missing = await head(request, "/no-such-page/");
    expect(missing.status).toBe(404);
    expect(missing.robots).toContain("noindex");
    // The 404 body is drawn in the browser; its title arrives with it.
    await page.goto("/no-such-page/");
    await expect(page).toHaveTitle("Page not found · Atelino");
    await page.goto("/fr/no-such-page/");
    await expect(page).toHaveTitle("Page introuvable · Atelino");
  });
});

test("SEC-1 requests posing as Server Actions are refused (the site has none)", async ({ request }) => {
  for (const path of ["/", "/fr/", "/tools/merge-pdf/"]) {
    const r = await request.post(path, { headers: { "Next-Action": "y", "Content-Type": "text/plain" }, data: "[]" });
    expect(r.status(), path).toBe(400);
  }
  expect((await request.get("/")).status()).toBe(200);
});
