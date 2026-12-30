import type { MetadataRoute } from "next";
import { site } from "@/lib/site.ts";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/sante" }, sitemap: `${site.url}/sitemap.xml` };
}
