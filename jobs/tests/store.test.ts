// Needs a MongoDB to write to: TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { normalize, type RawJob } from "../collector/normalize.ts";
import { closeMissing, hideDuplicates, save, setDescription } from "../collector/store.ts";
import { closeDb, db, ensureIndexes, offers } from "../src/lib/db.ts";
import { getOffer, overview, readSearch, search, type Params } from "../src/lib/search.ts";

const uri = process.env.TEST_MONGODB_URI;
const skip = uri ? false : "TEST_MONGODB_URI is not set";
const day = (n: number) => new Date(Date.UTC(2026, 11, n));
const job = (n: number, o: Partial<RawJob> = {}): RawJob => ({ title: `Poste ${n}`, company: "Acme", url: `https://acme.fr/${n}`, location: "Paris, France", postedAt: day(n).getTime(), ...o });
const put = (jobs: RawJob[], now: Date) => save(jobs.map((j) => normalize(j, "t", "t:acme", now)!));
const titles = async (p: Params) => (await search(readSearch(p))).items.map((i) => i.title);

before(async () => {
  if (!uri) return;
  process.env.MONGODB_URI = uri;
  process.env.MONGODB_DB = `offres_test_${process.pid}`;
  await ensureIndexes();
});
after(async () => {
  if (!uri) return;
  await (await db()).dropDatabase();
  await closeDb();
});

test("an offer's life: read, updated, closed, back again", { skip }, async () => {
  await put([job(1, { description: "Texte" }), job(2, { postedAt: undefined, salary: { min: 40000 } })], day(10));
  await put([job(1, { title: "Poste renommé" })], day(11));
  assert.equal(await closeMissing("t:acme", day(11)), 1);
  const all = await (await offers()).find().toArray();
  const one = all.find((o) => o.url.endsWith("/1"))!, two = all.find((o) => o.url.endsWith("/2"))!;
  assert.equal(one.title, "Poste renommé");
  assert.equal(one.description, "Texte"); // a list without text does not wipe it
  assert.deepEqual(one.firstSeen, day(10));
  assert.equal(two.live, false);
  assert.ok((await getOffer(two._id))!.closedAt);
  await put([job(1), job(2, { postedAt: undefined })], day(12));
  await hideDuplicates();
  const back = (await getOffer(two._id))!;
  assert.deepEqual([back.live, back.closedAt, back.salary], [true, undefined, undefined]);
  assert.deepEqual(back.postedAt, day(10)); // first seen, not moved by each reading
});

test("a contract read in the separate text survives the next list", { skip }, async () => {
  await put([job(20)], day(20));
  const id = (await (await offers()).findOne({ url: "https://acme.fr/20" }))!._id;
  await setDescription(id, "Contrat : CDI", "cdi");
  await put([job(20)], day(21));
  assert.equal((await getOffer(id))!.contract, "cdi");
  await put([job(20, { description: "Nouveau texte" })], day(22));
  assert.equal((await getOffer(id))!.contract, undefined);
});

test("the same offer twice is shown once, and never revives a closed one", { skip }, async () => {
  await (await offers()).deleteMany({});
  await put([job(1, { title: "Même poste" }), job(2, { title: "Même poste" }), job(3)], day(10));
  await put([job(1, { title: "Même poste" }), job(2, { title: "Même poste" })], day(11));
  await closeMissing("t:acme", day(11));
  assert.equal(await hideDuplicates(), 1);
  assert.equal(await hideDuplicates(), 1);
  const r = await search(readSearch({}));
  assert.deepEqual(r.items.map((i) => i.postedAt), [day(2)]);
  assert.equal((await overview()).total, 1);
});

test("searching", { skip }, async () => {
  await (await offers()).deleteMany({});
  await put([
    job(1, { title: "Développeuse Python", location: "Lyon, France" }),
    job(2, { title: "Chef de projet", description: "Vous codez en Python.", workplaceType: "hybrid" }),
    job(3, { title: "Infirmière", location: "Marseille, France", salary: { min: 30000, max: 35000 } }),
    job(4, { title: "Stage marketing" }),
    job(5, { title: "Administrateur DevOps" }),
  ], day(10));
  assert.deepEqual(await titles({ q: "python" }), ["Développeuse Python", "Chef de projet"]); // title first, though older
  assert.deepEqual(await titles({ q: "developer" }), ["Développeuse Python"]);
  assert.deepEqual(await titles({ q: "développeur" }), ["Développeuse Python"]); // not DevOps
  assert.deepEqual(await titles({ q: "infirmier" }), ["Infirmière"]);
  assert.deepEqual(await titles({ q: "infirmier python" }), []);
  assert.deepEqual(await titles({ lieu: "Rhône" }), ["Développeuse Python"]);
  assert.deepEqual(await titles({ lieu: "13001" }), ["Infirmière"]);
  assert.deepEqual(await titles({ lieu: "Auvergne-Rhône-Alpes" }), ["Développeuse Python"]);
  assert.deepEqual(await titles({ contrat: "stage" }), ["Stage marketing"]);
  assert.deepEqual(await titles({ teletravail: "1" }), ["Chef de projet"]);
  assert.deepEqual(await titles({ salaire: "30000" }), ["Infirmière"]);
  assert.equal((await titles({ lieu: "France" })).length, 5);
});

test("pages follow on without gaps or repeats across title and text matches", { skip }, async () => {
  await (await offers()).deleteMany({});
  await put(Array.from({ length: 45 }, (_, i) => job((i % 28) + 1, { url: `https://acme.fr/p${i}`, title: i < 25 ? `Python ${i}` : `Autre ${i}`, description: "python" })), day(30));
  const seen = (await Promise.all([1, 2, 3].map((p) => titles({ q: "python", page: String(p) })))).flat();
  assert.equal(seen.length, 45);
  assert.equal(new Set(seen).size, 45);
  assert.ok(seen.slice(0, 25).every((t) => t.startsWith("Python")));
});
