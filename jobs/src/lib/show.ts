import type { Card } from "./offer.ts";
import { slugify } from "./text.ts";

export const offerPath = (o: Pick<Card, "_id" | "title" | "company">) => `/offre/${slugify(`${o.title} ${o.company}`) || "offre"}-${o._id}`;
export const offerId = (slug: string) => slug.slice(slug.lastIndexOf("-") + 1);

export const WORKPLACE = { remote: "Télétravail complet", hybrid: "Télétravail partiel", onsite: "Sur site" } as const;

export function salaryLabel(o: Pick<Card, "salary" | "salaryText">): string | undefined {
  if (o.salaryText) return o.salaryText;
  const s = o.salary;
  if (!s) return undefined;
  let f: Intl.NumberFormat;
  try {
    f = new Intl.NumberFormat("fr-FR", { style: "currency", currency: s.currency, maximumFractionDigits: 0 });
  } catch {
    return undefined; // a currency nobody knows
  }
  const { min, max } = s;
  const range = min !== undefined && max !== undefined && min !== max ? `${f.format(min)} à ${f.format(max)}`
    : min !== undefined && max === undefined ? `À partir de ${f.format(min)}`
    : min === undefined ? `Jusqu'à ${f.format(max!)}` : f.format(min);
  return `${range} brut par an`;
}

const DAY = 86400_000;
const parisDay = (d: Date) => Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d));

export function when(o: Pick<Card, "postedAt" | "dated">, now = new Date()): string {
  const verb = o.dated ? "Publiée" : "Repérée";
  const n = Math.round((parisDay(now) - parisDay(o.postedAt)) / DAY);
  if (n <= 0) return `${verb} aujourd'hui`;
  if (n === 1) return `${verb} hier`;
  if (n <= 30) return `${verb} il y a ${n} jours`;
  return `${verb} le ${new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long" }).format(o.postedAt)}`;
}

export type Block = { kind: "p" | "h"; text: string } | { kind: "ul"; items: string[] };
const BULLET = /^\s*(?:[-*•·–▪●◦‣✔✅➡]|\u2022)\s+/;

/** Plain text from an employer, back into paragraphs, lists and short headings. */
export function blocks(text: string): Block[] {
  const out: Block[] = [];
  for (const line of text.split("\n")) {
    const t = line.trim();
    if (!t) continue;
    const last = out.at(-1);
    if (BULLET.test(line)) {
      const item = t.replace(BULLET, "");
      if (last?.kind === "ul") last.items.push(item);
      else out.push({ kind: "ul", items: [item] });
    } else if (t.length < 70 && /[:?!]$/.test(t)) out.push({ kind: "h", text: t.replace(/\s*:$/, "") });
    else out.push({ kind: "p", text: t });
  }
  // A short line without a full stop, right above a paragraph or a list, is a heading.
  return out.map((b, i) => {
    const next = out[i + 1];
    const heads = b.kind === "p" && b.text.length < 60 && !/[.,;…]$/.test(b.text) && (next?.kind === "ul" || (next?.kind === "p" && next.text.length > 80));
    return heads ? { kind: "h", text: b.text } : b;
  });
}
