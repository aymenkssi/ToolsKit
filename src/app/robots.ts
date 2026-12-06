import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

// Pages that must not appear in search results also carry a noindex tag; this only
// keeps crawlers away from the admin and the API, which have nothing to show them.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin/", "/fr/admin/"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
