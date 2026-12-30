// Turning titles and searches into comparable words. Both sides go through the same
// functions, so what matters is that they agree, not that the stems look like French.

export function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/c\+\+/g, " cplusplus ")
    .replace(/\b([cf])#/g, " $1sharp ")
    .replace(/(^|\s)\.net\b/g, " dotnet ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const STOP = new Set(
  "de du des la le les l d un une en et ou a au aux pour par sur dans avec chez the of and in for to with at an hf fh hfx mf".split(" "),
);

/** Drops gender and plural: infirmière, infirmiers -> infirmier; vendeuse -> vendeur. */
export function stem(w: string): string {
  if (w.length < 5) return w.length === 4 && w.endsWith("s") ? w.slice(0, -1) : w;
  return w
    .replace(/(euses?|eures?|eurs)$/, "eur")
    .replace(/trices?$/, "teur")
    .replace(/(ieres?|iers)$/, "ier")
    .replace(/(iennes?|iens)$/, "ien")
    .replace(/aux$/, "al")
    .replace(/(?<=..)s$/, "")
    .replace(/(?<=...)e$/, "");
}

export function words(s: string): string[] {
  const out = new Set<string>();
  for (const w of fold(s).split(" ")) {
    if (!w || STOP.has(w) || (w.length === 1 && w !== "c" && w !== "r")) continue;
    out.add(stem(w));
  }
  return [...out];
}

// A few job words that postings write in either language.
const SYNONYMS = [
  ["developpeur", "developer", "dev"],
  ["ingenieur", "engineer"],
  ["commercial", "sales"],
  ["comptable", "accountant"],
  ["stagiaire", "stage", "internship", "intern"],
  ["alternance", "alternant", "apprenti", "apprentissage"],
  ["donnees", "data"],
  ["juriste", "legal"],
  ["recruteur", "recruiter"],
  ["serveur", "serveuse"],
].map((g) => [...new Set(g.map(stem))]);

/** Each search word, followed by its equivalents. An offer must match every word, by any equivalent. */
export function queryTerms(q: string): string[][] {
  return words(q.slice(0, 120))
    .slice(0, 8)
    .map((w) => [w, ...(SYNONYMS.find((g) => g.includes(w)) ?? []).filter((x) => x !== w)]);
}

export function slugify(s: string): string {
  return fold(s).replace(/ /g, "-").slice(0, 80).replace(/-+$/, "");
}
