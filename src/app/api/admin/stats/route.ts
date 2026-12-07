// Totals of the anonymous counters over the last N days (7, 30 or 90).
import type { NextRequest } from "next/server";
import { guard, noStore } from "@/lib/server/admin";
import { getStore, parisDay, type Counts } from "@/lib/server/store";

const add = (into: Counts, from: Counts) => {
  for (const [k, v] of Object.entries(from)) into[k] = (into[k] ?? 0) + v;
};
const sum = (c: Counts) => Object.values(c).reduce((a, b) => a + b, 0);
const top = (c: Counts, n = 20) => Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, n).map(([key, count]) => ({ key, count }));

export async function GET(req: NextRequest) {
  const denied = guard(req);
  if (denied) return denied;
  const asked = Number(req.nextUrl.searchParams.get("days"));
  const days = [7, 30, 90].includes(asked) ? asked : 30;
  const now = Date.now();
  const list = Array.from({ length: days }, (_, i) => parisDay(new Date(now - (days - 1 - i) * 86_400_000)));
  let rows;
  try {
    rows = await getStore().days(list[0], list[list.length - 1]);
  } catch {
    return Response.json({ error: "store-unavailable" }, { status: 503 });
  }
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const views: Counts = {}, tools: Counts = {}, lang: Counts = {}, device: Counts = {}, country: Counts = {};
  for (const r of rows) {
    add(views, r.views);
    add(tools, r.tools);
    add(lang, r.lang);
    add(device, r.device);
    add(country, r.country ?? {});
  }
  return Response.json(
    {
      days,
      storage: getStore().kind,
      totals: { views: sum(views), toolUses: sum(tools) },
      daily: list.map((day) => ({ day, views: sum(byDay.get(day)?.views ?? {}), toolUses: sum(byDay.get(day)?.tools ?? {}) })),
      pages: top(views),
      tools: top(tools),
      lang: top(lang),
      device: top(device),
      country: top(country, 250),
    },
    { headers: noStore },
  );
}
