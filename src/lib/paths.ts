// Which URLs are real pages. Shared by the proxy (404 status) and the top bar
// breadcrumb, so the server and the browser agree on "not found".
import { TOOLS, activeCategories } from "./registry";

const TOOL_SLUGS = new Set(TOOLS.map((t) => t.slug));
const CATEGORY_SLUGS = new Set<string>(activeCategories().map((c) => c.slug));
export const STATIC_PAGES = new Set(["", "all-tools", "recent", "favorites", "settings", "contact", "about", "privacy", "terms", "design", "offline"]);

/** A path that matches no route at all, so Next serves its static not-found page with a 404. */
export const MISSING_PATH = "/tools/__missing__/x/";

export function isKnownPath(pathname: string) {
  const [first = "", second, third] = pathname.split("/").filter(Boolean);
  if (first === "tools") return !!second && TOOL_SLUGS.has(second) && !third;
  if (second) return false;
  return STATIC_PAGES.has(first) || CATEGORY_SLUGS.has(first);
}
