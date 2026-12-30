import type { MetadataRoute } from "next";
import { offers } from "@/lib/db.ts";
import { REGIONS } from "@/lib/geo.ts";
import type { Card } from "@/lib/offer.ts";
import { offerPath } from "@/lib/show.ts";
import { site } from "@/lib/site.ts";

export const dynamic = "force-dynamic";

/** The newest offers with a text; a sitemap may hold 50,000 addresses. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const list = await (await offers()).find({ live: true, description: { $ne: "" } }).project<Card>({ title: 1, company: 1, postedAt: 1 }).sort({ postedAt: -1, _id: 1 }).limit(45_000).toArray();
  return [
    ...["", "/offres", "/a-propos", ...REGIONS.map((r) => `/region/${r.slug}`)].map((p) => ({ url: `${site.url}${p}` })),
    ...list.map((o) => ({ url: `${site.url}${offerPath(o)}`, lastModified: o.postedAt })),
  ];
}
