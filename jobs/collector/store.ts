import type { AnyBulkWriteOperation } from "mongodb";
import { offers } from "../src/lib/db.ts";
import type { Offer } from "../src/lib/offer.ts";
import { words } from "../src/lib/text.ts";
import type { Fresh } from "./normalize.ts";

const OPTIONAL = ["remote", "contract", "partTime", "salary", "salaryText", "sourceId"] as const;

export async function save(list: Fresh[]) {
  if (!list.length) return;
  const ops = list.map((o): AnyBulkWriteOperation<Offer> => {
    const { _id, postedAt, description, body, ...rest } = o;
    // A field the source stopped giving must go, not linger. The contract may come from a text
    // read separately, so only a list that carries the text can take it away.
    const gone = Object.fromEntries([["closedAt", 1], ...OPTIONAL.filter((k) => o[k] === undefined && (k !== "contract" || description)).map((k) => [k, 1])]);
    return {
      updateOne: {
        filter: { _id },
        update: {
          // Without a date from the source, the day it was first seen stays; and a list that
          // carries no text must not wipe the text read separately.
          $set: { ...rest, ...(o.dated ? { postedAt } : {}), ...(description ? { description, body } : {}) },
          $setOnInsert: { firstSeen: o.lastSeen, live: true, ...(o.dated ? {} : { postedAt }), ...(description ? {} : { description, body }) },
          $unset: gone,
        },
        upsert: true,
      },
    };
  });
  await (await offers()).bulkWrite(ops, { ordered: false });
}

/** After a complete read of a list: what it no longer has is closed. */
export async function closeMissing(board: string, now: Date): Promise<number> {
  const r = await (await offers()).updateMany({ board, lastSeen: { $lt: now }, closedAt: { $exists: false } }, { $set: { closedAt: now, live: false } });
  return r.modifiedCount;
}

export async function setDescription(id: string, description: string, contract?: Offer["contract"]) {
  await (await offers()).updateOne({ _id: id }, { $set: { description, body: words(description).slice(0, 500), ...(contract ? { contract } : {}) } });
}

/** The same title, company and place more than once: only the newest is shown. */
export async function hideDuplicates(): Promise<number> {
  const col = await offers();
  const open = { closedAt: { $exists: false } };
  const groups = col.aggregate<{ ids: string[] }>(
    [{ $match: open }, { $sort: { postedAt: -1, _id: 1 } }, { $group: { _id: "$dupKey", ids: { $push: "$_id" } } }, { $match: { "ids.1": { $exists: true } } }],
    { allowDiskUse: true },
  );
  const hidden: string[] = [];
  for await (const g of groups) hidden.push(...g.ids.slice(1));
  await col.updateMany({ ...open, _id: { $in: hidden }, live: true }, { $set: { live: false } });
  await col.updateMany({ ...open, _id: { $nin: hidden }, live: false }, { $set: { live: true } });
  return hidden.length;
}
