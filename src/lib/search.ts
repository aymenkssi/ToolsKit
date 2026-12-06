// Tool search (S03 palette, S04 filter, 404). MiniSearch over the registry
// plus a small synonym map, so "shrink pdf" or "combine" still find the tool.

import MiniSearch from "minisearch";
import { TOOLS, byRank, getCategory, type Tool } from "./registry";
import { translate } from "./i18n";

const SYNONYMS: Record<string, string> = {
  shrink: "compress",
  smaller: "compress",
  reduce: "compress",
  combine: "merge",
  join: "merge",
  beautify: "format",
  prettify: "format",
  pretty: "format",
  photo: "image",
  picture: "image",
  pic: "image",
  jpg: "jpeg",
  // French words people type for the same jobs.
  fusionner: "merge",
  assembler: "merge",
  combiner: "merge",
  compresser: "compress",
  reduire: "compress",
  réduire: "compress",
  alleger: "compress",
  alléger: "compress",
  diviser: "split",
  separer: "split",
  séparer: "split",
  decouper: "split",
  découper: "split",
  convertir: "convert",
  redimensionner: "resize",
  photos: "image",
  "mot de passe": "password",
};

/** The French words of a tool's copy that its English copy doesn't already have, so shared words like "AVIF" don't count twice. */
function frenchOnly(english: string[]) {
  const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const en = new Set(english.flatMap(words));
  return [...new Set(english.flatMap((x) => words(translate("fr", x))))].filter((w) => !en.has(w)).join(" ");
}

const index = new MiniSearch<Tool & { id: string; categoryName: string; keywordText: string; frText: string }>({
  // Every tool is indexed in English and French, so either language finds it.
  fields: ["name", "short", "keywordText", "categoryName", "frText"],
  storeFields: ["slug"],
  searchOptions: {
    boost: { name: 3, frText: 2.5, keywordText: 2, categoryName: 1.5 },
    prefix: true,
    // Allow two edits on words of 4+ letters (a swapped pair of letters is two edits).
    fuzzy: (term) => (term.length < 4 ? 0 : Math.max(2, Math.round(term.length * 0.25))),
    combineWith: "AND",
  },
});

index.addAll(
  TOOLS.map((t) => ({
    ...t,
    id: t.slug,
    categoryName: getCategory(t.category)?.name ?? "",
    keywordText: t.keywords.join(" "),
    frText: frenchOnly([t.name, t.short, getCategory(t.category)?.name ?? ""]),
  })),
);

function expand(q: string) {
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => SYNONYMS[w] ?? w)
    .join(" ");
}

export function searchTools(q: string, limit = 8): Tool[] {
  const query = expand(q.trim());
  if (!query) return [];
  let hits = index.search(query);
  // Fall back to OR so a long query with one odd word still finds something.
  if (!hits.length) hits = index.search(query, { combineWith: "OR" });
  const seen = new Set<string>();
  const out: Tool[] = [];
  for (const h of hits) {
    const t = TOOLS.find((x) => x.slug === h.id);
    if (t && !seen.has(t.slug)) {
      seen.add(t.slug);
      out.push(t);
    }
  }
  return out.slice(0, limit);
}

export function suggestedTools(limit = 5) {
  return [...TOOLS].sort(byRank).slice(0, limit);
}
