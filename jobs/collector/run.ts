// Reads every source once and updates the database. Run it a few times a day:
//   npm run collect                    all sources
//   npm run collect -- --only lever    one kind of careers site
import { extractDescription } from "../vendor/career-ops/providers/smartrecruiters.mjs";
import { fetchJson, sleep } from "../vendor/career-ops/providers/_http.mjs";
import { contractOf } from "../src/lib/contract.ts";
import { closeDb, db, ensureIndexes, offers } from "../src/lib/db.ts";
import type { Offer } from "../src/lib/offer.ts";
import * as franceTravail from "./france-travail.ts";
import { normalize, type Fresh, type RawJob } from "./normalize.ts";
import { boards, read, type Board } from "./sources.ts";
import { closeMissing, hideDuplicates, save, setDescription } from "./store.ts";

const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : undefined;
const started = new Date();
const report = { started, boards: 0, failed: [] as string[], partial: [] as string[], offers: 0, closed: 0, duplicates: 0 };

const inFrance = (jobs: RawJob[], source: string, board: string) =>
  [...new Map(jobs.map((j) => normalize(j, source, board, started)).filter((o): o is Fresh => !!o).map((o) => [o._id, o])).values()];

// These give each employer its own address; the others put everyone behind one API,
// which is asked for one list at a time.
const OWN_HOST = new Set(["teamtailor", "recruitee", "personio"]);

/** The kinds of careers sites run side by side. */
async function readBoards(ats: string, list: Board[]) {
  const queue = [...list];
  await Promise.all(Array.from({ length: OWN_HOST.has(ats) ? 4 : 1 }, () => readQueue(ats, queue)));
}

async function readQueue(ats: string, queue: Board[]) {
  for (let b = queue.shift(); b; b = queue.shift()) {
    const key = `${ats}:${b.careers_url}`;
    try {
      const jobs = await read(b);
      const found = inFrance(jobs, ats, key);
      await save(found);
      // A list cut short says nothing about what is missing from it.
      if (jobs.truncated) report.partial.push(b.name);
      else report.closed += await closeMissing(key, started);
      report.boards++;
      report.offers += found.length;
      console.log(`${ats} ${b.name}: ${found.length} en France sur ${jobs.length}`);
    } catch (e) {
      report.failed.push(`${b.name} (${ats}): ${(e as Error).message}`);
      console.warn(`${ats} ${b.name}: échec, ${(e as Error).message}`);
    }
    await sleep(400);
  }
}

/** SmartRecruiters lists carry no text: read it offer by offer, a limited number each time. */
async function fillDescriptions(limit: number) {
  const todo = await (await offers()).find({ source: "smartrecruiters", live: true, description: "", sourceId: { $exists: true } }).sort({ postedAt: -1 }).limit(limit).toArray();
  const next = async () => {
    for (let o = todo.shift(); o; o = todo.shift()) {
      await fillOne(o);
      await sleep(200);
    }
  };
  await Promise.all([next(), next()]);
}

async function fillOne(o: Offer) {
    try {
      const slug = new URL(o.url).pathname.split("/")[1];
      const text: string = extractDescription(await fetchJson(`https://api.smartrecruiters.com/v1/companies/${slug}/postings/${encodeURIComponent(o.sourceId!)}`));
      if (text) await setDescription(o._id, text, o.contract ?? contractOf(o.title, undefined, text));
    } catch {
      // The offer stays as it is; the next run tries again.
    }
}

async function readFranceTravail() {
  const board = "france-travail";
  const col = await offers();
  const first = !(await col.findOne({ source: board }));
  for await (const jobs of franceTravail.recent(first ? 31 : 3)) {
    const found = inFrance(jobs, board, board);
    await save(found);
    report.offers += found.length;
  }
  // Only recent offers are listed, so the older ones are asked about one by one.
  const old = await col.find({ source: board, closedAt: { $exists: false }, lastSeen: { $lt: started } }).sort({ lastSeen: 1 }).limit(4000).project<{ _id: string; sourceId: string }>({ sourceId: 1 }).toArray();
  for (const o of old) {
    const now = new Date();
    if (await franceTravail.stillOpen(o.sourceId)) await col.updateOne({ _id: o._id }, { $set: { lastSeen: now } });
    else { await col.updateOne({ _id: o._id }, { $set: { closedAt: now, live: false } }); report.closed++; }
    await sleep(200);
  }
  report.boards++;
}

await ensureIndexes();
const byAts = Object.groupBy(boards(), (b) => b.ats);
const jobs = Object.entries(byAts).filter(([ats]) => !only || only === ats).map(([ats, list]) => readBoards(ats, list!));
if (franceTravail.configured() && (!only || only === "france-travail")) {
  jobs.push(readFranceTravail().catch((e) => { report.failed.push(`France Travail: ${e.message}`); console.warn(`France Travail: échec, ${e.message}`); }));
}
await Promise.all(jobs);
if (!only || only === "smartrecruiters") await fillDescriptions(Number(process.env.DETAILS_PER_RUN) || 1500);
report.duplicates = await hideDuplicates();
await (await db()).collection("runs").insertOne({ ...report, finished: new Date() });
console.log(`\n${report.boards} sources lues, ${report.offers} offres en France, ${report.closed} fermées, ${report.duplicates} doublons masqués, ${report.failed.length} échecs`);
await closeDb();
// Every source failing is a broken collector, not a quiet day.
process.exitCode = report.boards === 0 ? 1 : 0;
