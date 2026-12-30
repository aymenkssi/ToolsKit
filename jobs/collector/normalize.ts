import { createHash } from "node:crypto";
import { contractOf, type Contract } from "../src/lib/contract.ts";
import { locate, placeKeys, placeLabel } from "../src/lib/geo.ts";
import type { Offer, Salary } from "../src/lib/offer.ts";
import { fold, words } from "../src/lib/text.ts";

/** The common shape every source gives; see vendor/career-ops/providers/_types.js. */
export interface RawJob {
  title: string;
  url: string;
  company: string;
  location?: string;
  locations?: string[];
  country?: string;
  workplaceType?: "remote" | "hybrid" | "onsite";
  employmentType?: string;
  description?: string;
  postedAt?: number;
  salary?: { min?: number; max?: number; currency?: string; period?: string };
  externalId?: string;
  listingIdentity?: { ats_provider: string; board_slug: string; posting_id: string };
  /** Set by sources that already know (France Travail). */
  contract?: Contract;
  salaryText?: string;
}

export type Fresh = Omit<Offer, "firstSeen" | "live" | "closedAt">;

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

function safeUrl(u: string): string | null {
  try {
    const p = new URL(u);
    return p.protocol === "https:" || p.protocol === "http:" ? p.href : null;
  } catch {
    return null;
  }
}

function salaryOf(s: RawJob["salary"]): Salary | undefined {
  const ok = (n?: number) => (typeof n === "number" && n >= 1000 && n <= 2_000_000 ? Math.round(n) : undefined);
  const min = ok(s?.min), max = ok(s?.max);
  if (min === undefined && max === undefined) return undefined;
  return { ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}), currency: (s?.currency || "EUR").toUpperCase() };
}

/** One offer in France, or null when it is elsewhere or unusable. */
export function normalize(raw: RawJob, source: string, board: string, now: Date): Fresh | null {
  const title = clean(raw.title ?? "").slice(0, 200);
  const url = safeUrl(raw.url);
  const company = clean(raw.company ?? "").slice(0, 120);
  if (!title || !url) return null;
  const { france, places } = locate([raw.location, ...(raw.locations ?? [])], raw.country);
  if (!france) return null;
  const id = raw.listingIdentity ? Object.values(raw.listingIdentity).join("/") : url;
  const description = (raw.description ?? "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, 30_000);
  const contract = raw.contract ?? contractOf(title, raw.employmentType, description);
  const salary = salaryOf(raw.salary);
  const dated = typeof raw.postedAt === "number" && raw.postedAt > 0;
  const text = fold(`${raw.location ?? ""} ${title}`);
  const remote = raw.workplaceType ?? (/\b(hybrid|hybride)\b/.test(text) ? "hybrid" : /\b(full remote|remote|teletravail)\b/.test(text) ? "remote" : undefined);
  return {
    _id: createHash("sha256").update(id).digest("hex").slice(0, 16),
    source, board, url, title, company, places, description,
    ...(raw.listingIdentity?.posting_id || raw.externalId ? { sourceId: raw.listingIdentity?.posting_id ?? raw.externalId } : {}),
    ...(remote ? { remote } : {}),
    ...(contract ? { contract } : {}),
    ...(raw.employmentType === "part_time" ? { partTime: true } : {}),
    ...(salary ? { salary } : {}),
    ...(raw.salaryText ? { salaryText: raw.salaryText } : {}),
    postedAt: new Date(dated ? Math.min(raw.postedAt!, now.getTime()) : now),
    dated,
    lastSeen: now,
    dupKey: [title, company, places.map(placeLabel).sort().join()].map(fold).join("|"),
    terms: words(`${title} ${company}`),
    body: words(description).slice(0, 500),
    placeKeys: placeKeys(places),
  };
}
