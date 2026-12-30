import { fold } from "./text.ts";

export const CONTRACTS = { cdi: "CDI", cdd: "CDD", interim: "Intérim", alternance: "Alternance", stage: "Stage", freelance: "Freelance" } as const;
export type Contract = keyof typeof CONTRACTS;
export const isContract = (s: string): s is Contract => Object.hasOwn(CONTRACTS, s);

/**
 * The contract, when the source says it. "Full-time" is not a contract, so an offer that
 * only says that stays without one rather than being called a CDI.
 */
export function contractOf(title: string, employmentType?: string, description = ""): Contract | undefined {
  const t = ` ${fold(title)} `;
  if (/ (alternance|alternante?s?|apprentie?s?|apprentissage|apprentice(ship)?|contrat pro(fessionnalisation)?) /.test(t)) return "alternance";
  if (/ (stage|stagiaire|intern|internship) /.test(t)) return "stage";
  if (/ (freelance|independant|independante|auto entrepreneur) /.test(t)) return "freelance";
  if (/ interim(aire)? /.test(t)) return "interim";
  if (/ cdd /.test(t)) return "cdd";
  if (/ cdi /.test(t)) return "cdi";
  if (employmentType === "internship") return "stage";
  const d = ` ${fold(description)} `;
  const said = (["cdi", "cdd"] as const).filter((c) => d.includes(` ${c} `));
  if (/ (type de contrat|contrat|contract( type)?|poste en|job type) (en )?cdi /.test(d)) return "cdi";
  if (said.length === 1) return said[0];
  if (/ (permanent contract|permanent position|contrat a duree indeterminee) /.test(d)) return "cdi";
  if (employmentType === "temporary") return "cdd";
  return undefined;
}
