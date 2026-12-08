// The service worker script, built from the registry and the build output, so
// every page and every code chunk is cached on the first visit (flow F12).
// Prerendered at build time: the file list is read once, synchronously.
import { createHash } from "node:crypto";
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { CATEGORIES, TOOLS, categoryHref, toolHref } from "@/lib/registry";
import { withLocale } from "@/lib/i18n";

function staticFiles(): string[] {
  const root = join(process.cwd(), ".next", "static");
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (!name.endsWith(".map")) out.push("/_next/static/" + relative(root, p).split("\\").join("/"));
    }
  };
  try {
    walk(root);
  } catch {
    /* no build output (dev): pages and chunks are cached as they are used */
  }
  return out.sort();
}

const EN_PAGES = [
  "/", "/all-tools/", "/recent/", "/favorites/", "/settings/", "/offline/", "/about/", "/privacy/", "/terms/", "/contact/", "/support/",
  ...CATEGORIES.filter((c) => TOOLS.some((t) => t.category === c.slug)).map((c) => categoryHref(c.slug)),
  ...TOOLS.map((t) => toolHref(t.slug)),
];
// Both languages, so switching language works offline too.
const PAGES = [...EN_PAGES, ...EN_PAGES.map((p) => withLocale("fr", p))];
const EXTRAS = ["/manifest.webmanifest", "/icon.svg", "/icons/icon-192.png"];

export function GET() {
  const assets = staticFiles();
  const version = createHash("sha256").update(JSON.stringify([PAGES, assets])).digest("hex").slice(0, 12);
  const body = `// Atelino service worker, version ${version}. Generated at build time.
const VERSION = ${JSON.stringify(version)};
const PAGES = ${JSON.stringify(PAGES)};
const ASSETS = ${JSON.stringify([...assets, ...EXTRAS])};
${SW_SOURCE}`;
  return new Response(body, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
}

// Plain JavaScript, run by the browser. Strategies:
// - pages: network first, so a deploy shows up at once; the cache when offline; /offline/ last
// - /_next/static and /vendor: cache first (file names change when content does)
// - everything else on this origin: network, falling back to the cache
// - other origins and /api: not touched
const SW_SOURCE = String.raw`
const CACHE = "tk-" + VERSION;
const RUNTIME = "tk-runtime";

async function fill(cache, urls) {
  // One failed file must not cancel the rest.
  await Promise.allSettled(urls.map(async (u) => {
    const res = await fetch(u, { cache: "no-cache" });
    if (res.ok) await cache.put(u, res);
  }));
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await fill(cache, ASSETS);
    await fill(cache, PAGES);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE && key !== RUNTIME) await caches.delete(key);
    await self.clients.claim();
  })());
});

function pageKey(url) {
  const u = new URL(url);
  return u.origin + u.pathname;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok && res.status === 200) (await caches.open(CACHE)).put(pageKey(req.url), res.clone());
        return res;
      } catch {
        const page = await caches.match(pageKey(req.url));
        if (page) return page;
        // Redirect rather than answer with the offline page's HTML under another
        // address: the page would hydrate with the wrong path.
        const offline = new URL(req.url).pathname.startsWith("/fr/") ? "/fr/offline/" : "/offline/";
        if (await caches.match(offline)) return Response.redirect(offline, 302);
        return Response.error();
      }
    })());
    return;
  }

  // React Server Component payloads vary by header; leave them to the network.
  // If one fails offline, the router falls back to a full page load, served above.
  if (req.headers.get("RSC") || url.searchParams.has("_rsc")) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/vendor/")) {
    event.respondWith((async () => {
      // Worker scripts read their settings from their own URL's query string, and a
      // worker's URL comes from the response. A rebuilt response has no URL of its own,
      // so the browser keeps the requested one, query included.
      const hit = (await caches.match(req)) || (await caches.match(req, { ignoreSearch: true }));
      if (hit) return new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers: hit.headers });
      const res = await fetch(req);
      if (res.ok) (await caches.open(RUNTIME)).put(req, res.clone());
      return res;
    })());
    return;
  }

  event.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res.ok && res.status === 200) (await caches.open(RUNTIME)).put(req, res.clone());
      return res;
    } catch {
      return (await caches.match(req)) || Response.error();
    }
  })());
});
`;
