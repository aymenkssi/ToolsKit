import type { Filter } from "mongodb";
import { CONTRACTS, isContract, type Contract } from "./contract.ts";
import { offers } from "./db.ts";
import { placeQuery, REGIONS } from "./geo.ts";
import type { Card, Offer } from "./offer.ts";
import { fold, queryTerms } from "./text.ts";

export const PAGE_SIZE = 20;
export const MAX_PAGE = 50;

export interface Search {
  q: string;
  lieu: string;
  contrat?: Contract;
  teletravail: boolean;
  salaire?: number;
  depuis?: number;
  page: number;
}
export type Params = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";

export function readSearch(p: Params): Search {
  const contrat = one(p.contrat);
  const n = (k: string, allowed: number[]) => allowed.find((a) => String(a) === one(p[k]));
  return {
    q: one(p.q).slice(0, 120),
    lieu: one(p.lieu).slice(0, 60),
    contrat: isContract(contrat) ? contrat : undefined,
    teletravail: one(p.teletravail) === "1",
    salaire: n("salaire", SALARIES),
    depuis: n("depuis", SINCE),
    page: Math.min(Math.max(Math.trunc(Number(one(p.page))) || 1, 1), MAX_PAGE),
  };
}
export const SALARIES = [25000, 30000, 40000, 50000, 60000, 80000];
export const SINCE = [1, 3, 7, 30];

export function searchUrl(s: Search, change: Partial<Search> = {}): string {
  const m = { ...s, page: 1, ...change };
  const u = new URLSearchParams();
  if (m.q) u.set("q", m.q);
  if (m.lieu) u.set("lieu", m.lieu);
  if (m.contrat) u.set("contrat", m.contrat);
  if (m.teletravail) u.set("teletravail", "1");
  if (m.salaire) u.set("salaire", String(m.salaire));
  if (m.depuis) u.set("depuis", String(m.depuis));
  if (m.page > 1) u.set("page", String(m.page));
  return `/offres${u.size ? `?${u}` : ""}`;
}

/** "Offres développeur à Lyon, en CDI" */
export function describe(s: Search): string {
  return `Offres d'emploi${s.q ? ` ${s.q}` : ""}${s.lieu ? ` à ${s.lieu}` : ""}${s.contrat ? `, ${CONTRACTS[s.contrat]}` : ""}${s.teletravail ? ", télétravail possible" : ""}`;
}

// fold() leaves only a-z, 0-9 and spaces, so these are safe to put in a pattern.
const starts = (w: string) => new RegExp(`^${w}`);

export function filters(s: Search): { base: Filter<Offer>; title: Filter<Offer>[]; anywhere: Filter<Offer>[] } {
  const base: Filter<Offer> = { live: true };
  const place = placeQuery(s.lieu);
  if (place && place !== "france") {
    // An exact name first ("Paris" is not "Paris-l'Hôpital"); a code or region is always whole.
    base.placeKeys = /^\d|^2[ab]$/.test(place) || REGIONS.some((r) => fold(r.name) === place) ? place : starts(place);
  }
  if (s.contrat) base.contract = s.contrat;
  if (s.teletravail) base.remote = { $in: ["remote", "hybrid"] };
  if (s.salaire) base.$or = [{ "salary.max": { $gte: s.salaire } }, { "salary.min": { $gte: s.salaire } }];
  if (s.depuis) base.postedAt = { $gte: new Date(Date.now() - s.depuis * 86400_000) };
  const terms = queryTerms(s.q);
  // In a title, the start of the typed word is enough from 3 letters, or a whole equivalent
  // ("dev" must not bring in DevOps). A description needs the typed word itself.
  const inTitle = ([w, ...same]: string[]) => [w.length >= 3 ? starts(w) : w, ...same];
  return {
    base,
    title: terms.map((alts) => ({ terms: { $in: inTitle(alts) } })),
    anywhere: terms.map((alts) => ({ $or: [{ terms: { $in: inTitle(alts) } }, { body: alts[0] }] })),
  };
}

const CARD = { title: 1, company: 1, places: 1, remote: 1, contract: 1, partTime: 1, salary: 1, salaryText: 1, postedAt: 1, dated: 1 } as const;
const SORT = { postedAt: -1, _id: 1 } as const;

/** Offers whose title matches come first, then those that only mention the words. */
export async function search(s: Search): Promise<{ total: number; items: Card[] }> {
  const col = await offers();
  const { base, title, anywhere } = filters(s);
  const skip = (s.page - 1) * PAGE_SIZE;
  const find = (f: Filter<Offer>, from: number, n: number) => col.find(f).project<Card>(CARD).sort(SORT).skip(from).limit(n).maxTimeMS(5000).toArray();
  if (!title.length) {
    const [total, items] = await Promise.all([col.countDocuments(base, { maxTimeMS: 5000 }), find(base, skip, PAGE_SIZE)]);
    return { total, items };
  }
  const first: Filter<Offer> = { $and: [base, ...title] };
  const rest: Filter<Offer> = { $and: [base, ...anywhere, { $nor: [{ $and: title }] }] };
  const [nFirst, nRest] = await Promise.all([col.countDocuments(first, { maxTimeMS: 5000 }), col.countDocuments(rest, { maxTimeMS: 5000 })]);
  const items = skip < nFirst ? await find(first, skip, PAGE_SIZE) : [];
  if (items.length < PAGE_SIZE && nRest) items.push(...(await find(rest, Math.max(skip - nFirst, 0), PAGE_SIZE - items.length)));
  return { total: nFirst + nRest, items };
}

export async function getOffer(id: string): Promise<Offer | null> {
  return /^[0-9a-f]{16}$/.test(id) ? (await offers()).findOne({ _id: id }) : null;
}

export async function overview() {
  const col = await offers();
  const [total, latest, byRegion, companies] = await Promise.all([
    col.countDocuments({ live: true }),
    col.find({ live: true, dated: true }).project<Card>(CARD).sort(SORT).limit(6).toArray(),
    col.aggregate<{ _id: string; n: number }>([
      { $match: { live: true } },
      { $project: { r: { $setUnion: ["$places.region", []] } } },
      { $unwind: "$r" },
      { $group: { _id: "$r", n: { $sum: 1 } } },
      { $sort: { n: -1 } },
    ]).toArray(),
    col.distinct("company", { live: true }).then((c) => c.length),
  ]);
  return { total, latest, companies, byRegion: byRegion.filter((r) => r._id) };
}
