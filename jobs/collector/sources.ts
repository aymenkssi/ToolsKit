import { readFileSync } from "node:fs";
import ashby from "../vendor/career-ops/providers/ashby.mjs";
import greenhouse from "../vendor/career-ops/providers/greenhouse.mjs";
import lever from "../vendor/career-ops/providers/lever.mjs";
import personio from "../vendor/career-ops/providers/personio.mjs";
import recruitee from "../vendor/career-ops/providers/recruitee.mjs";
import smartrecruiters from "../vendor/career-ops/providers/smartrecruiters.mjs";
import { htmlToText } from "../vendor/career-ops/providers/_html-to-text.mjs";
import { fetchText, makeHttpCtx } from "../vendor/career-ops/providers/_http.mjs";
import teamtailor from "../vendor/career-ops/providers/teamtailor.mjs";
import type { RawJob } from "./normalize.ts";

export interface Board { ats: string; name: string; careers_url: string }
export interface Provider {
  id: string;
  fetch(entry: Board, ctx: unknown): Promise<RawJob[] & { truncated?: unknown }>;
}

export const PROVIDERS = Object.fromEntries(
  ([ashby, greenhouse, lever, personio, recruitee, smartrecruiters, teamtailor] as unknown as Provider[]).map((p) => [p.id, p]),
);

/** Teamtailor's feed carries the full text, which the copied provider leaves out. */
export function feedDescriptions(xml: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const [, item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const link = item.match(/<link>([\s\S]*?)<\/link>/i)?.[1].trim();
    const html = item.match(/<description>([\s\S]*?)<\/description>/i)?.[1];
    if (link && html) out.set(link, htmlToText(html.replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, "")));
  }
  return out;
}

export async function read(b: Board): ReturnType<Provider["fetch"]> {
  const ctx = makeHttpCtx();
  if (b.ats !== "teamtailor") return PROVIDERS[b.ats].fetch(b, ctx);
  const texts = new Map<string, string>();
  const jobs = await PROVIDERS.teamtailor.fetch(b, {
    ...ctx,
    fetchText: async (url: string, opts: unknown) => {
      const xml = await fetchText(url, opts);
      for (const [k, v] of feedDescriptions(xml)) texts.set(k, v);
      return xml;
    },
  });
  for (const j of jobs) j.description ??= texts.get(j.url);
  return jobs;
}

export const boards = (): Board[] => JSON.parse(readFileSync(new URL("../data/boards.fr.json", import.meta.url), "utf8"));
