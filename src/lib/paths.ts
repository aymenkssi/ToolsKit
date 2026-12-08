// Which URLs are real pages. Shared by the proxy (404 status) and the top bar
// breadcrumb, so the server and the browser agree on "not found".
import { TOOLS, activeCategories } from "./registry";

const TOOL_SLUGS = new Set(TOOLS.map((t) => t.slug));
const CATEGORY_SLUGS = new Set<string>(activeCategories().map((c) => c.slug));
export const STATIC_PAGES = new Set(["", "admin", "all-tools", "recent", "favorites", "settings", "contact", "about", "privacy", "terms", "support", "design", "offline"]);

/** Where the proxy sends unknown addresses: a page that always answers 404, in the reader's language. */
export const missingPath = (locale: string) => `/${locale}/missing/`;

export function isKnownPath(pathname: string) {
  const [first = "", second, third] = pathname.split("/").filter(Boolean);
  if (first === "tools") return !!second && TOOL_SLUGS.has(second) && !third;
  if (second) return false;
  return STATIC_PAGES.has(first) || CATEGORY_SLUGS.has(first);
}
