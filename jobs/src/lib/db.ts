import { MongoClient, type Collection, type Db } from "mongodb";
import type { Offer } from "./offer.ts";

const g = globalThis as unknown as { __jobsMongo?: Promise<MongoClient> };

export async function db(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  // A failed first connection must not be remembered forever.
  g.__jobsMongo ??= new MongoClient(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 5000 }).connect().catch((e) => {
    g.__jobsMongo = undefined;
    throw e;
  });
  return (await g.__jobsMongo).db(process.env.MONGODB_DB || "offres");
}
export const offers = async (): Promise<Collection<Offer>> => (await db()).collection<Offer>("offers");
export async function closeDb() {
  const c = g.__jobsMongo;
  g.__jobsMongo = undefined;
  await (await c)?.close();
}

/** Closed offers are deleted after 30 days: their page says "no longer available" until then. */
export async function ensureIndexes() {
  const c = await offers();
  await c.createIndexes([
    { key: { live: 1, postedAt: -1, _id: 1 } },
    { key: { live: 1, terms: 1, postedAt: -1 } },
    { key: { live: 1, body: 1 } },
    { key: { live: 1, placeKeys: 1, postedAt: -1 } },
    { key: { board: 1, lastSeen: 1 } },
    { key: { dupKey: 1 } },
    { key: { closedAt: 1 }, expireAfterSeconds: 30 * 86400 },
  ]);
}
