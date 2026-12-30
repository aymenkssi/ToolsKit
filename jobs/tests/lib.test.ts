import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSalary, toRaw } from "../collector/france-travail.ts";
import { normalize } from "../collector/normalize.ts";
import { feedDescriptions } from "../collector/sources.ts";
import { htmlToText } from "../vendor/career-ops/providers/_html-to-text.mjs";
import { contractOf } from "../src/lib/contract.ts";
import { DEPTS, locate, placeQuery } from "../src/lib/geo.ts";
import { filters, readSearch, searchUrl } from "../src/lib/search.ts";
import { blocks, offerId, offerPath, salaryLabel, when } from "../src/lib/show.ts";
import { queryTerms, words } from "../src/lib/text.ts";

const at = (...a: Parameters<typeof locate>) => {
  const l = locate(...a);
  return l.france ? l.places.map((p) => `${p.city ?? ""}/${p.deptCode ?? ""}/${p.region ?? ""}`) : null;
};

test("places in France", () => {
  assert.equal(DEPTS.length, 101);
  assert.deepEqual(at(["Paris"]), ["Paris/75/Île-de-France"]);
  assert.deepEqual(at(["Paris, IDF, France, Hybrid"]), ["Paris/75/Île-de-France"]);
  assert.deepEqual(at(["75 - PARIS 11"], "France"), ["Paris/75/Île-de-France"]);
  assert.deepEqual(at(["69003 Lyon 3e"]), ["Lyon/69/Auvergne-Rhône-Alpes"]);
  assert.deepEqual(at(["Paris · Levallois-Perret · France"]), ["Paris/75/Île-de-France", "Levallois-Perret/92/Île-de-France"]);
  assert.deepEqual(at(["Menton, France"]), ["Menton/06/Provence-Alpes-Côte d'Azur"]);
  assert.deepEqual(at(["Lyon 🇫🇷; Germany 🇩🇪"]), ["Lyon/69/Auvergne-Rhône-Alpes"]);
  assert.deepEqual(at(["Remote - France"]), []);
  assert.deepEqual(at(["Paris; London; UK"], "France"), ["Paris/75/Île-de-France"]);
  assert.deepEqual(at(["Vienne, France"])?.length, 1);
});

test("places elsewhere are refused, even with a French-sounding name", () => {
  for (const p of ["Paris, Texas", "Paris, TX, United States", "London", "Berlin, Germany", "Vienne", "Nice, California", "Laval, Québec, Canada", "Remote", ""]) assert.equal(at([p]), null, p);
});

test("the place box", () => {
  assert.equal(placeQuery("75011"), "75");
  assert.equal(placeQuery("Lyon 3e"), "lyon");
  assert.equal(placeQuery("idf"), "ile de france");
  assert.equal(placeQuery("20200 Bastia"), "2b");
  assert.equal(placeQuery("Saint-Étienne"), "saint etienne");
});

test("words ignore accents, gender and plural", () => {
  assert.deepEqual(words("Infirmière"), words("INFIRMIERS"));
  assert.deepEqual(words("Vendeuse"), words("vendeurs"));
  assert.deepEqual(words("Technicienne"), words("techniciens"));
  assert.deepEqual(words("Directrice"), words("Directeur"));
  assert.deepEqual(words("Commerciaux"), words("commerciale"));
  assert.notDeepEqual(words("C++"), words("C"));
  assert.ok(queryTerms("développeur")[0].includes("developer"));
  assert.deepEqual(queryTerms("de la ("), []);
});

test("the contract is only what the source says", () => {
  assert.equal(contractOf("Alternance - Assistant RH"), "alternance");
  assert.equal(contractOf("Data Scientist Intern"), "stage");
  assert.equal(contractOf("Développeur H/F", "full_time"), undefined);
  assert.equal(contractOf("Développeur", "full_time", "Type de contrat : CDI"), "cdi");
  assert.equal(contractOf("Vendeur", undefined, "CDI ou CDD selon profil"), undefined);
  assert.equal(contractOf("International Sales"), undefined);
});

test("France Travail offers", () => {
  assert.deepEqual(parseSalary("Mensuel de 2000.0 Euros à 2500.0 Euros sur 12.0 mois"), { min: 24000, max: 30000, currency: "EUR" });
  assert.deepEqual(parseSalary("Horaire de 12.0 Euros"), { min: 21840, max: 21840, currency: "EUR" });
  assert.equal(parseSalary("Selon profil"), undefined);
  const raw = toRaw({ id: "123ABC", intitule: "Boulanger / Boulangère", dateCreation: "2026-12-29T08:00:00.000Z", lieuTravail: { libelle: "35 - RENNES" }, typeContrat: "CDD", description: "x", salaire: { libelle: "Annuel de 24000.0 Euros" } });
  const o = normalize(raw, "france-travail", "france-travail", new Date())!;
  assert.equal(o.contract, "cdd");
  assert.equal(o.places[0].city, "Rennes");
  assert.equal(o.url, "https://candidat.francetravail.fr/offres/recherche/detail/123ABC");
  assert.equal(o.salaryText, "Annuel de 24000 €");
});

test("an offer with a dangerous link or a future date", () => {
  const now = new Date("2026-12-30T10:00:00Z");
  const base = { title: "X", company: "Y", location: "Paris" };
  assert.equal(normalize({ ...base, url: "javascript:alert(1)" }, "s", "b", now), null);
  assert.deepEqual(normalize({ ...base, url: "https://a.fr/1", postedAt: now.getTime() + 1e9 }, "s", "b", now)!.postedAt, now);
});

test("search settings survive a round trip and refuse nonsense", () => {
  const s = readSearch({ q: "chef de projet", lieu: "Lyon", contrat: "cdi", teletravail: "1", salaire: "40000", depuis: "7", page: "3" });
  assert.equal(searchUrl(s, { page: 3 }), "/offres?q=chef+de+projet&lieu=Lyon&contrat=cdi&teletravail=1&salaire=40000&depuis=7&page=3");
  const bad = readSearch({ contrat: "constructor", salaire: "1", page: "-4", q: ["a", "b"], depuis: "x" });
  assert.deepEqual([bad.contrat, bad.salaire, bad.page, bad.q, bad.depuis], [undefined, undefined, 1, "a", undefined]);
  assert.equal(filters(readSearch({ q: ".*($where" })).title.length, 1); // only "where" is left
});

test("what the page shows", () => {
  const o = { _id: "0123456789abcdef", title: "Développeur·se C++", company: "L'Été" };
  assert.equal(offerPath(o), "/offre/developpeur-se-cplusplus-l-ete-0123456789abcdef");
  assert.equal(offerId(offerPath(o)), o._id);
  assert.match(salaryLabel({ salary: { min: 40000, max: 50000, currency: "EUR" } })!, /^40.000\s€ à 50.000\s€ brut par an$/);
  assert.equal(salaryLabel({ salary: { min: 1, currency: "???" } }), undefined);
  const now = new Date("2026-12-30T23:30:00Z"); // already the 31st in Paris
  assert.equal(when({ postedAt: new Date("2026-12-30T10:00:00Z"), dated: true }, now), "Publiée hier");
  assert.deepEqual(blocks("Missions :\n- a\n- b\n\nTexte."), [{ kind: "h", text: "Missions" }, { kind: "ul", items: ["a", "b"] }, { kind: "p", text: "Texte." }]);
});

test("descriptions keep their paragraphs and lists", () => {
  assert.equal(htmlToText("<h2>Missions</h2>\n<ul>\n<li><p>Un &amp; deux</p></li><li>Trois</li></ul><p>Fin<br/>ici</p>"), "Missions\n- Un & deux\n- Trois\nFin\nici");
  assert.equal(htmlToText("&lt;p&gt;Un&lt;/p&gt;&lt;p&gt;Deux&lt;/p&gt;<script>x</script>"), "Un\nDeux");
  assert.equal(htmlToText("sans balise\ndeuxième ligne"), "sans balise\ndeuxième ligne");
});

test("the text in a Teamtailor feed", () => {
  const m = feedDescriptions("<rss><channel><item><title>T</title><description>&lt;p&gt;Bonjour &amp;amp; merci&lt;/p&gt;</description><link>https://x.fr/1</link></item></channel></rss>");
  assert.equal(m.get("https://x.fr/1")?.trim(), "Bonjour & merci");
});
