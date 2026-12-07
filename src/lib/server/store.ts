// Where the admin's settings and the anonymous daily counters live.
// MongoDB when MONGODB_URI is set; otherwise memory, which is fine for
// development but forgets everything on restart (the admin page says so).
import { MongoClient, type Collection } from "mongodb";

export interface Settings {
  contactTo?: string;
  contactFrom?: string;
  /** Encrypted with ADMIN_SECRET, never stored in clear. */
  brevoKey?: string;
  statsEnabled?: boolean;
  updatedAt?: string;
}

export type Counts = Record<string, number>;
export interface Day {
  day: string; // YYYY-MM-DD, Paris time
  views: Counts; // by page path
  tools: Counts; // by tool slug: results produced
  lang: Counts;
  device: Counts;
  country: Counts; // by two-letter country code, or "unknown"
}

export type Hit = { day: string; kind: "view"; path: string; lang: string; device: string; country: string } | { day: string; kind: "tool"; slug: string };

export interface Store {
  kind: "mongodb" | "memory";
  getSettings(): Promise<Settings>;
  saveSettings(s: Settings): Promise<void>;
  addHit(h: Hit): Promise<void>;
  /** Days from `from` to `to` inclusive that have any counts, oldest first. */
  days(from: string, to: string): Promise<Day[]>;
}

const emptyDay = (day: string): Day => ({ day, views: {}, tools: {}, lang: {}, device: {}, country: {} });
const inc = (c: Counts, k: string) => void (c[k] = (c[k] ?? 0) + 1);

export function memoryStore(): Store {
  let settings: Settings = {};
  const days = new Map<string, Day>();
  return {
    kind: "memory",
    async getSettings() { return { ...settings }; },
    async saveSettings(s) { settings = { ...s }; },
    async addHit(h) {
      const d = days.get(h.day) ?? emptyDay(h.day);
      days.set(h.day, d);
      if (h.kind === "view") { inc(d.views, h.path); inc(d.lang, h.lang); inc(d.device, h.device); inc(d.country, h.country); }
      else inc(d.tools, h.slug);
    },
    async days(from, to) {
      return [...days.values()].filter((d) => d.day >= from && d.day <= to).sort((a, b) => a.day.localeCompare(b.day)).map((d) => structuredClone(d));
    },
  };
}

// Counter keys become MongoDB field names: no dots, no leading $.
const field = (k: string) => k.replace(/\./g, "_").replace(/^\$/, "_");

export function mongoStore(uri: string, dbName: string): Store {
  const g = globalThis as unknown as { __tkMongo?: Promise<MongoClient> };
  g.__tkMongo ??= new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 5000 }).connect();
  const db = async () => (await g.__tkMongo!).db(dbName);
  const settingsCol = async () => (await db()).collection<Settings & { _id: string }>("settings");
  const daysCol = async (): Promise<Collection<Day & { _id: string }>> => (await db()).collection<Day & { _id: string }>("stats_days");
  return {
    kind: "mongodb",
    async getSettings() {
      const doc = await (await settingsCol()).findOne({ _id: "site" });
      if (!doc) return {};
      const { _id, ...rest } = doc;
      void _id;
      return rest;
    },
    async saveSettings(s) {
      await (await settingsCol()).replaceOne({ _id: "site" }, { ...s }, { upsert: true });
    },
    async addHit(h) {
      const $inc: Record<string, number> =
        h.kind === "view"
          ? { [`views.${field(h.path)}`]: 1, [`lang.${field(h.lang)}`]: 1, [`device.${field(h.device)}`]: 1, [`country.${field(h.country)}`]: 1 }
          : { [`tools.${field(h.slug)}`]: 1 };
      await (await daysCol()).updateOne({ _id: h.day }, { $inc, $setOnInsert: { day: h.day } }, { upsert: true });
    },
    async days(from, to) {
      const docs = await (await daysCol()).find({ _id: { $gte: from, $lte: to } }).sort({ _id: 1 }).toArray();
      return docs.map(({ _id, ...d }) => ({ ...emptyDay(_id), ...d, day: _id }));
    },
  };
}

let store: Store | null = null;
export function getStore(): Store {
  const uri = process.env.MONGODB_URI;
  store ??= uri ? mongoStore(uri, process.env.MONGODB_DB || "atelino") : memoryStore();
  return store;
}
/** Tests swap the store. */
export function setStore(s: Store | null) {
  store = s;
}

/** Today in Paris, as YYYY-MM-DD. Counters roll over at local midnight. */
export function parisDay(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
