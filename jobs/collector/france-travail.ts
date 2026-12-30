// France Travail's official "Offres d'emploi v2" API (https://francetravail.io).
// Access is granted on request; without FRANCE_TRAVAIL_CLIENT_ID and _SECRET this source is skipped.
import { fetchJson, sleep } from "../vendor/career-ops/providers/_http.mjs";
import type { Contract } from "../src/lib/contract.ts";
import { DEPTS } from "../src/lib/geo.ts";
import type { RawJob } from "./normalize.ts";

const TOKEN_URL = "https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=%2Fpartenaire";
const API = "https://api.francetravail.io/partenaire/offresdemploi/v2/offres";
const PAGE = 150;
const LAST = 3149; // the API refuses to page further
const PAUSE_MS = 250;

export const configured = () => !!(process.env.FRANCE_TRAVAIL_CLIENT_ID && process.env.FRANCE_TRAVAIL_CLIENT_SECRET);

let token: { value: string; until: number } | undefined;
async function auth(): Promise<Record<string, string>> {
  if (!token || Date.now() > token.until) {
    const r = await fetchJson(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: process.env.FRANCE_TRAVAIL_CLIENT_ID!,
        client_secret: process.env.FRANCE_TRAVAIL_CLIENT_SECRET!,
        scope: "api_offresdemploiv2 o2dsoffre",
      }).toString(),
    });
    token = { value: r.access_token, until: Date.now() + (r.expires_in - 60) * 1000 };
  }
  return { authorization: `Bearer ${token.value}`, accept: "application/json" };
}

/** An empty result is a 204 with no body, which is not JSON. */
async function get(url: string): Promise<unknown> {
  try {
    return await fetchJson(url, { headers: await auth() });
  } catch (e) {
    if (e instanceof SyntaxError) return null;
    throw e;
  }
}

const CONTRACT: Record<string, Contract> = { CDI: "cdi", CDD: "cdd", MIS: "interim", SAI: "cdd", LIB: "freelance" };

/** "Mensuel de 2000.0 Euros à 2500.0 Euros sur 12.0 mois" -> yearly bounds. */
export function parseSalary(label = ""): RawJob["salary"] {
  const per = /^Annuel/i.test(label) ? 1 : /^Mensuel/i.test(label) ? 12 : /^Horaire/i.test(label) ? 1820 : 0;
  if (!per) return undefined;
  const n = [...label.replace(/sur\s+[\d.,]+\s*mois/i, "").matchAll(/(\d+(?:[.,]\d+)?)\s*Euros/gi)].map((m) => Number(m[1].replace(",", ".")) * per);
  return n.length ? { min: n[0], max: n[1] ?? n[0], currency: "EUR" } : undefined;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the API's own shape
export function toRaw(o: any): RawJob {
  return {
    title: o.intitule,
    url: o.origineOffre?.urlOrigine ?? `https://candidat.francetravail.fr/offres/recherche/detail/${o.id}`,
    company: o.entreprise?.nom ?? "Entreprise non communiquée",
    location: o.lieuTravail?.libelle,
    country: "France",
    description: o.description,
    postedAt: Date.parse(o.dateCreation) || undefined,
    externalId: o.id,
    listingIdentity: { ats_provider: "france-travail", board_slug: "v2", posting_id: String(o.id) },
    contract: o.alternance ? "alternance" : CONTRACT[o.typeContrat],
    employmentType: /partiel/i.test(o.dureeTravailLibelleConverti ?? "") ? "part_time" : undefined,
    salary: parseSalary(o.salaire?.libelle),
    salaryText: o.salaire?.libelle?.replace(/(\d+)\.0+\b/g, "$1").replace(/Euros/g, "€"),
  };
}

/** Offers published in the last `days` (1, 3, 7, 14 or 31), department by department. */
export async function* recent(days: number): AsyncGenerator<RawJob[]> {
  for (const d of DEPTS) {
    for (let from = 0; from <= LAST; from += PAGE) {
      const to = Math.min(from + PAGE - 1, LAST);
      const q = new URLSearchParams({ departement: d.code, publieeDepuis: String(days), range: `${from}-${to}` });
      const r = (await get(`${API}/search?${q}`)) as { resultats?: unknown[] } | null;
      const items = r?.resultats ?? [];
      if (items.length) yield items.map(toRaw);
      if (items.length < PAGE) break;
      await sleep(PAUSE_MS);
    }
    await sleep(PAUSE_MS);
  }
}

/** Whether an offer is still published. A failed request is not an answer, so it throws. */
export async function stillOpen(id: string): Promise<boolean> {
  try {
    return (await get(`${API}/${encodeURIComponent(id)}`)) !== null;
  } catch (e) {
    if ([404, 410].includes((e as { status?: number }).status ?? 0)) return false;
    throw e;
  }
}
