// Anonymous counters. Adds one to today's count for a page or a tool and
// stores nothing else: no IP address, no cookie, no user agent, no identifier.
// The country is read from the IP address in memory; only its code is counted.
import { deviceOf, isBot, isToolSlug, statPath } from "@/lib/stats";
import { getStore, parisDay } from "@/lib/server/store";
import { statsEnabled } from "@/lib/server/settings";
import { countryOf } from "@/lib/server/geo";

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 60;
const recent = new Map<string, number[]>(); // per server instance, in memory only

function flooding(ip: string) {
  const now = Date.now();
  const list = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  recent.set(ip, list);
  if (recent.size > 5000) recent.clear();
  return list.length > MAX_PER_WINDOW;
}

const done = () => new Response(null, { status: 204 });

export async function POST(req: Request) {
  // Only the site's own pages count, and never bots.
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return done();
  const ua = req.headers.get("user-agent");
  if (isBot(ua)) return done();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (flooding(ip)) return done();

  let body: { k?: unknown; p?: unknown; s?: unknown };
  try {
    body = JSON.parse((await req.text()).slice(0, 500));
  } catch {
    return done();
  }
  if (!(await statsEnabled())) return done();

  const day = parisDay();
  try {
    if (body.k === "view" && typeof body.p === "string") {
      const page = statPath(body.p);
      if (page) await getStore().addHit({ day, kind: "view", path: page.path, lang: page.lang, device: deviceOf(ua), country: await countryOf(req.headers) });
    } else if (body.k === "tool" && isToolSlug(body.s)) {
      await getStore().addHit({ day, kind: "tool", slug: body.s });
    }
  } catch (e) {
    console.error("hit: store unavailable", (e as Error).message);
  }
  return done();
}
