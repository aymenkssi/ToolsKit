// The visitor's country, for the anonymous counters. The IP address is looked up in
// memory and dropped: only the two-letter country code is counted, never the address.
// Country data: DB-IP's free IP to Country Lite (CC BY 4.0, https://db-ip.com), shipped
// as an npm package so updating it is an `npm update`.
import path from "node:path";
import { open, type CountryResponse, type Reader } from "maxmind";

type Row = { country_code?: string };
let reader: Promise<Reader<CountryResponse & Row> | null> | null = null;

function db() {
  reader ??= open<CountryResponse & Row>(path.join(process.cwd(), "node_modules/@ip-location-db/dbip-country-mmdb/dbip-country.mmdb")).catch((e) => {
    console.error("geo: country database unavailable", (e as Error).message);
    return null;
  });
  return reader;
}

const CODE = /^[A-Z]{2}$/;
/** Codes that are not a country: unknown, Tor, private networks. */
const NOT_A_COUNTRY = new Set(["XX", "T1", "ZZ", "EU", "AP"]);

/** Two-letter country code (ISO 3166-1), or "unknown". Never throws. */
export async function countryOf(headers: Headers): Promise<string> {
  // A CDN in front (Cloudflare) already knows: trust its header when there is one.
  const cdn = headers.get("cf-ipcountry")?.toUpperCase();
  if (cdn && CODE.test(cdn) && !NOT_A_COUNTRY.has(cdn)) return cdn;
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim();
  if (!ip) return "unknown";
  try {
    const r = (await db())?.get(ip.replace(/^::ffff:/, ""));
    const code = (r?.country_code ?? r?.country?.iso_code)?.toUpperCase();
    return code && CODE.test(code) && !NOT_A_COUNTRY.has(code) ? code : "unknown";
  } catch {
    return "unknown"; // not an IP address
  }
}
