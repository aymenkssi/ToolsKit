// Where in France an offer is. Sources write places in every possible way
// ("Paris", "Paris, Île-de-France, France", "75 - PARIS 11", "Remote - France"),
// so this recognises what it can and never guesses the rest.
import communes from "./communes.json" with { type: "json" };
import { fold, slugify } from "./text.ts";

const REGION_DEPTS: Record<string, string> = {
  "Auvergne-Rhône-Alpes": "01 Ain|03 Allier|07 Ardèche|15 Cantal|26 Drôme|38 Isère|42 Loire|43 Haute-Loire|63 Puy-de-Dôme|69 Rhône|73 Savoie|74 Haute-Savoie",
  "Bourgogne-Franche-Comté": "21 Côte-d'Or|25 Doubs|39 Jura|58 Nièvre|70 Haute-Saône|71 Saône-et-Loire|89 Yonne|90 Territoire de Belfort",
  Bretagne: "22 Côtes-d'Armor|29 Finistère|35 Ille-et-Vilaine|56 Morbihan",
  "Centre-Val de Loire": "18 Cher|28 Eure-et-Loir|36 Indre|37 Indre-et-Loire|41 Loir-et-Cher|45 Loiret",
  Corse: "2A Corse-du-Sud|2B Haute-Corse",
  "Grand Est": "08 Ardennes|10 Aube|51 Marne|52 Haute-Marne|54 Meurthe-et-Moselle|55 Meuse|57 Moselle|67 Bas-Rhin|68 Haut-Rhin|88 Vosges",
  "Hauts-de-France": "02 Aisne|59 Nord|60 Oise|62 Pas-de-Calais|80 Somme",
  "Île-de-France": "75 Paris|77 Seine-et-Marne|78 Yvelines|91 Essonne|92 Hauts-de-Seine|93 Seine-Saint-Denis|94 Val-de-Marne|95 Val-d'Oise",
  Normandie: "14 Calvados|27 Eure|50 Manche|61 Orne|76 Seine-Maritime",
  "Nouvelle-Aquitaine": "16 Charente|17 Charente-Maritime|19 Corrèze|23 Creuse|24 Dordogne|33 Gironde|40 Landes|47 Lot-et-Garonne|64 Pyrénées-Atlantiques|79 Deux-Sèvres|86 Vienne|87 Haute-Vienne",
  Occitanie: "09 Ariège|11 Aude|12 Aveyron|30 Gard|31 Haute-Garonne|32 Gers|34 Hérault|46 Lot|48 Lozère|65 Hautes-Pyrénées|66 Pyrénées-Orientales|81 Tarn|82 Tarn-et-Garonne",
  "Pays de la Loire": "44 Loire-Atlantique|49 Maine-et-Loire|53 Mayenne|72 Sarthe|85 Vendée",
  "Provence-Alpes-Côte d'Azur": "04 Alpes-de-Haute-Provence|05 Hautes-Alpes|06 Alpes-Maritimes|13 Bouches-du-Rhône|83 Var|84 Vaucluse",
  "Outre-mer": "971 Guadeloupe|972 Martinique|973 Guyane|974 La Réunion|976 Mayotte",
};

const CITIES: Record<string, string> = {
  "75": "Paris", "77": "Meaux|Melun|Chessy|Serris|Marne-la-Vallée|Fontainebleau",
  "78": "Versailles|Vélizy-Villacoublay|Saint-Quentin-en-Yvelines|Guyancourt|Poissy|Saint-Germain-en-Laye|Montigny-le-Bretonneux",
  "91": "Évry|Évry-Courcouronnes|Massy|Palaiseau|Les Ulis|Saclay|Gif-sur-Yvette|Orsay",
  "92": "Nanterre|Boulogne-Billancourt|Courbevoie|La Défense|Puteaux|Levallois-Perret|Issy-les-Moulineaux|Neuilly-sur-Seine|Clichy|Rueil-Malmaison|Suresnes|Montrouge|Malakoff|Gennevilliers|Asnières-sur-Seine|Colombes|Antony|Châtillon|Meudon|Bagneux|Sèvres|Clamart|Le Plessis-Robinson",
  "93": "Saint-Denis|Montreuil|Pantin|Saint-Ouen|Saint-Ouen-sur-Seine|Aubervilliers|Bobigny|Noisy-le-Grand|Tremblay-en-France|Aulnay-sous-Bois|Bagnolet",
  "94": "Créteil|Vincennes|Ivry-sur-Seine|Vitry-sur-Seine|Rungis|Charenton-le-Pont|Fontenay-sous-Bois|Orly|Arcueil|Gentilly|Villejuif",
  "95": "Cergy|Cergy-Pontoise|Argenteuil|Roissy-en-France|Pontoise|Sarcelles",
  "69": "Lyon|Villeurbanne|Vénissieux|Saint-Priest|Limonest|Écully|Bron|Villefranche-sur-Saône",
  "38": "Grenoble|Meylan|Bourgoin-Jallieu|Échirolles|Crolles", "42": "Saint-Étienne|Roanne", "63": "Clermont-Ferrand", "73": "Chambéry", "74": "Annecy|Archamps|Annemasse|Chamonix", "26": "Valence", "01": "Bourg-en-Bresse|Oyonnax", "03": "Vichy|Montluçon",
  "21": "Dijon", "25": "Besançon|Montbéliard", "71": "Chalon-sur-Saône|Mâcon", "90": "Belfort", "89": "Auxerre", "58": "Nevers",
  "35": "Rennes|Saint-Malo|Cesson-Sévigné", "29": "Brest|Quimper", "56": "Vannes|Lorient", "22": "Saint-Brieuc|Lannion",
  "37": "Tours", "45": "Orléans", "41": "Blois", "18": "Bourges", "28": "Chartres|Dreux", "36": "Châteauroux", "2A": "Ajaccio", "2B": "Bastia",
  "67": "Strasbourg|Haguenau|Illkirch-Graffenstaden", "68": "Mulhouse|Colmar", "57": "Metz|Thionville", "54": "Nancy", "51": "Reims|Châlons-en-Champagne", "10": "Troyes", "88": "Épinal", "08": "Charleville-Mézières",
  "59": "Lille|Roubaix|Tourcoing|Villeneuve-d'Ascq|Dunkerque|Valenciennes|Douai|Marcq-en-Barœul|Croix|Euratechnologies|Wasquehal", "62": "Arras|Lens|Calais|Boulogne-sur-Mer|Béthune", "80": "Amiens", "60": "Beauvais|Compiègne", "02": "Saint-Quentin|Laon|Soissons",
  "76": "Rouen|Le Havre", "14": "Caen", "27": "Évreux|Vernon", "50": "Cherbourg|Cherbourg-en-Cotentin", "61": "Alençon",
  "33": "Bordeaux|Mérignac|Pessac|Libourne", "64": "Pau|Bayonne|Biarritz|Anglet", "17": "La Rochelle|Rochefort", "86": "Poitiers", "87": "Limoges", "16": "Angoulême", "79": "Niort", "24": "Périgueux", "19": "Brive-la-Gaillarde", "40": "Mont-de-Marsan|Dax", "47": "Agen",
  "31": "Toulouse|Blagnac|Labège|Colomiers", "34": "Montpellier|Béziers|Sète", "30": "Nîmes", "66": "Perpignan", "81": "Albi|Castres", "65": "Tarbes", "82": "Montauban", "12": "Rodez", "11": "Carcassonne|Narbonne",
  "44": "Nantes|Saint-Nazaire|Saint-Herblain", "49": "Angers|Cholet", "72": "Le Mans", "85": "La Roche-sur-Yon", "53": "Laval",
  "13": "Marseille|Aix-en-Provence|Aubagne|Arles|Vitrolles|Marignane", "06": "Nice|Sophia Antipolis|Cannes|Antibes|Valbonne|Biot|Grasse", "83": "Toulon|Fréjus|Hyères", "84": "Avignon",
  "971": "Pointe-à-Pitre", "972": "Fort-de-France", "973": "Cayenne|Kourou", "974": "Saint-Denis de La Réunion",
};

export interface Dept { code: string; name: string; region: string }
export const DEPTS: Dept[] = Object.entries(REGION_DEPTS).flatMap(([region, list]) =>
  list.split("|").map((d) => ({ code: d.slice(0, d.indexOf(" ")), name: d.slice(d.indexOf(" ") + 1), region })),
);
export const REGIONS = Object.keys(REGION_DEPTS).map((name) => ({ name, slug: slugify(name) }));
export const regionBySlug = (slug: string) => REGIONS.find((r) => r.slug === slug);

const deptByCode = new Map(DEPTS.map((d) => [d.code, d]));
const deptByName = new Map(DEPTS.map((d) => [fold(d.name), d]));
const regionByName = new Map(REGIONS.map((r) => [fold(r.name), r.name]));
for (const [alias, name] of [["idf", "Île-de-France"], ["paris region", "Île-de-France"], ["region parisienne", "Île-de-France"], ["greater paris", "Île-de-France"], ["greater paris metropolitan region", "Île-de-France"], ["paca", "Provence-Alpes-Côte d'Azur"], ["brittany", "Bretagne"], ["normandy", "Normandie"]]) regionByName.set(alias, name);
const cityByName = new Map(Object.entries(CITIES).flatMap(([code, l]) => l.split("|").map((c) => [fold(c), { name: c, code }] as const)));

// Every commune of 500 people or more (geo.api.gouv.fr, Licence Ouverte; the largest wins when
// several share a name). Too many are also ordinary words, so they count only in a place known to be French.
const communeByName = new Map(Object.entries(communes as Record<string, string>).map(([name, code]) => [fold(name), { name, code }]));
const cityInFrance = (f: string) => cityByName.get(f) ?? communeByName.get(f) ?? communeByName.get(f.replace(/\bste\b/g, "sainte").replace(/\bst\b/g, "saint"));

// Names that also exist abroad or mean something else: they count only next to "France".
const AMBIGUOUS = new Set(["vienne", "nord", "centre", "manche", "lot", "valence", "vernon", "laval", "croix", "la croix", "orne", "loire", "landes", "jura"]);
// Neighbours listed next to a French place in the same posting: never a town to show.
const FOREIGN = /\b(belgium|belgique|brussels|bruxelles|germany|allemagne|berlin|munich|spain|espagne|madrid|barcelona|barcelone|italy|italie|milan|portugal|lisbon|lisbonne|united kingdom|uk|london|londres|ireland|dublin|switzerland|suisse|geneva|geneve|luxembourg|netherlands|amsterdam|sweden|stockholm|greece|athens|poland|warsaw|singapore|austria|morocco|maroc|casablanca|tunisia|usa|united states|canada|montreal|emea|europe)\b/;
const FRANCE = new Set(["france", "fr", "fra", "france metropolitaine", "metropolitan france"]);
const MODE = /\b(remote|teletravail|hybrid|hybride|onsite|on site|sur site|full|partiel|office|bureau|siege|hq|headquarters|anywhere|flexible|distributed|in|metropole|region|area|cedex|france|all|toute|entire|metropolitan|metropolitaine|nationwide)\b/g;

export function deptOfPostcode(cp: string): Dept | undefined {
  if (cp.startsWith("97")) return deptByCode.get(cp.slice(0, 3));
  if (cp.startsWith("20")) return deptByCode.get(Number(cp) < 20200 ? "2A" : "2B");
  return deptByCode.get(cp.slice(0, 2));
}

export interface Place { city?: string; dept?: string; deptCode?: string; region?: string }
export interface Located { france: boolean; places: Place[] }

const placeOf = (d: Dept | undefined, city?: string): Place =>
  ({ ...(city ? { city } : {}), ...(d ? { dept: d.name, deptCode: d.code, region: d.region } : {}) });

/** `alone`: nothing else describes the place, so a name nobody knows is still worth showing. */
function parseOne(segment: string, alone: boolean): { fr: boolean; place?: Place } {
  const parts = segment.split(/\s*[,/()]\s*|\s+[-–—]\s+/).filter(Boolean);
  let fr = false;
  let dept: Dept | undefined;
  let region: string | undefined;
  let city: string | undefined;
  let sure = false; // a place name that is only French
  const unknown: string[] = [];
  for (const raw of parts) {
    const cp = raw.match(/\b(\d{5})\b/);
    // Paris 11, PARIS 11E ARRONDISSEMENT, Lyon 3e, 75011 Paris
    const f = fold(raw.replace(/\b\d{5}\b/, "")).replace(/ (\d{1,2})( ?(e|er|eme|ieme))?( arrondissement)?$/, "").trim();
    if (cp) dept = deptOfPostcode(cp[1]) ?? dept;
    if (!f) continue;
    if (FRANCE.has(f)) { fr = true; continue; }
    if (/ france$/.test(f) && !cityByName.has(f)) fr = true;
    const bare = f.replace(MODE, " ").replace(/\s+/g, " ").trim();
    if (!bare) continue;
    const c = cityByName.get(f) ?? cityByName.get(bare);
    if (c && !city) { city = c.name; dept = deptByCode.get(c.code); sure ||= !AMBIGUOUS.has(bare); continue; }
    const r = regionByName.get(f) ?? regionByName.get(bare);
    if (r) { region = r; sure = true; continue; }
    const d = deptByName.get(f) ?? deptByName.get(bare) ?? (/^\d{2,3}$|^2[ab]$/.test(f) ? deptByCode.get(f.toUpperCase()) : undefined);
    if (d) { dept ??= d; sure ||= !AMBIGUOUS.has(bare) && !/\d/.test(f); continue; }
    unknown.push(raw.trim());
  }
  // "Paris, Texas": a French city beside a name we do not know is not enough.
  const known = fr || (sure && (unknown.length === 0 || region !== undefined));
  if (!known) return { fr: false };
  if (!city && fr) {
    for (const u of unknown) {
      const c = cityInFrance(fold(u)) ?? cityInFrance(fold(u).replace(MODE, " ").replace(/\s+/g, " ").trim());
      if (c && (!dept || dept.code === c.code)) { city = c.name; dept = deptByCode.get(c.code); break; }
    }
    const u = unknown[0];
    if (!city && alone && u && !FOREIGN.test(fold(u)) && /^[\p{L} '’.-]{3,39}$/u.test(u)) city = titleCase(u);
  }
  const place = placeOf(dept, city);
  if (!place.region && region) place.region = region;
  return { fr: true, place: place.city || place.region ? place : undefined };
}

const titleCase = (s: string) =>
  s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : s;

/** Reads every place a source gives and keeps the French ones. */
export function locate(texts: (string | undefined)[], country?: string): Located {
  const places: Place[] = [];
  const isFr = country ? FRANCE.has(fold(country)) : undefined;
  let france = isFr === true;
  for (const t of new Set(texts)) {
    const segs = (t ?? "").replace(/\p{Regional_Indicator}/gu, "").split(/\s*[;|·•]\s*|\s+(?:or|ou|and|et)\s+/).filter((s) => s.trim());
    for (const seg of segs) {
      const { fr, place } = parseOne(isFr ? `${seg}, France` : seg, segs.length === 1);
      if (!fr) continue;
      france = true;
      if (place && !places.some((p) => p.city === place.city && p.region === place.region)) places.push(place);
    }
  }
  // "Île-de-France" beside "Paris" adds nothing.
  const kept = places.filter((p) => p.city || !places.some((q) => q !== p && q.city && q.region === p.region));
  return { france, places: kept.slice(0, 12) };
}

/** What a visitor may type in the place box for this offer to match. */
export const placeKeys = (places: Place[]) =>
  [...new Set(places.flatMap((p) => [p.city, p.dept, p.deptCode, p.region]).filter((x): x is string => !!x).map(fold))];

/** The place box, read the same way: "75011" -> "75", "Lyon 3e" -> "lyon". */
export function placeQuery(s: string): string {
  const cp = s.match(/\b\d{5}\b/);
  if (cp) { const d = deptOfPostcode(cp[0]); if (d) return fold(d.code); }
  const f = fold(s.slice(0, 60)).replace(/ \d{1,2}( ?(e|er|eme))?( arrondissement)?$/, "");
  return fold(regionByName.get(f) ?? f);
}

export const placeLabel = (p: Place) =>
  p.city ? (p.deptCode && p.city !== p.dept ? `${p.city} (${p.deptCode})` : p.city) : (p.dept ?? p.region ?? "France");
