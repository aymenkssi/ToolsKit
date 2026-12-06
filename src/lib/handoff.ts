"use client";

// Passes a tool's output to the next tool ("Next:" buttons, flow F08) and a
// home-page drop to its tool. IndexedDB holds large files and survives the
// navigation; each handoff is read once and deleted in the same transaction.
// If IndexedDB is unavailable (some private modes), an in-memory box is used,
// which works for in-app navigation.

export type HandoffFile = { name: string; type: string; blob: Blob };
export type Payload = { files?: HandoffFile[]; text?: string };
type Record_ = Payload & { id: string; from: string; to: string; createdAt: number; expiresAt: number };

const DB = "tk";
const STORE = "handoff";
const TTL_MS = 60 * 60 * 1000;
const memory = new Map<string, Record_>();

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("no indexedDB"));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore(STORE, { keyPath: "id" });
      store.createIndex("expiresAt", "expiresAt");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function done(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const toFiles = (files: File[]): HandoffFile[] => files.map((f) => ({ name: f.name, type: f.type, blob: f }));
export const fromFiles = (files: HandoffFile[] = []): File[] =>
  files.map((f) => (f.blob instanceof File ? f.blob : new File([f.blob], f.name, { type: f.type })));

/** Stores a payload for `to` and returns its id. */
export async function put(from: string, to: string, payload: Payload): Promise<string> {
  const now = Date.now();
  const rec: Record_ = { id: crypto.randomUUID(), from, to, createdAt: now, expiresAt: now + TTL_MS, ...payload };
  try {
    const db = await open();
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(rec);
    await done(tx);
    db.close();
  } catch {
    memory.set(rec.id, rec);
  }
  return rec.id;
}

/** Reads a payload once. Returns undefined if it is gone, expired, or meant for another tool. */
export async function take(id: string, to: string): Promise<Payload | undefined> {
  let rec = memory.get(id);
  memory.delete(id);
  if (!rec) {
    try {
      const db = await open();
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      rec = await new Promise<Record_ | undefined>((resolve, reject) => {
        const r = store.get(id);
        r.onsuccess = () => resolve(r.result as Record_ | undefined);
        r.onerror = () => reject(r.error);
      });
      store.delete(id);
      await done(tx);
      db.close();
    } catch {
      return undefined;
    }
  }
  if (!rec || rec.to !== to || rec.expiresAt < Date.now()) return undefined;
  return { files: rec.files, text: rec.text };
}

/** Deletes expired handoffs. Runs once per app start, when the browser is idle. */
export async function sweep() {
  try {
    const db = await open();
    const tx = db.transaction(STORE, "readwrite");
    const range = IDBKeyRange.upperBound(Date.now());
    const req = tx.objectStore(STORE).index("expiresAt").openCursor(range);
    req.onsuccess = () => {
      const c = req.result;
      if (c) {
        c.delete();
        c.continue();
      }
    };
    await done(tx);
    db.close();
  } catch {
    /* nothing to clean */
  }
}

export function handoffUrl(slug: string, id: string) {
  return `/tools/${slug}/?from=${encodeURIComponent(id)}`;
}
