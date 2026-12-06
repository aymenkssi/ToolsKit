"use client";

// Hands input from one page to the next during client-side navigation
// (home drop zone -> tool page). Kept in memory: files never touch storage.
// The tool page takes it once; a full reload starts clean.

export type InboxItem = { files?: File[]; text?: string };

const box = new Map<string, InboxItem>();

export function sendTo(slug: string, item: InboxItem) {
  box.set(slug, item);
}

export function takeFor(slug: string): InboxItem | undefined {
  const item = box.get(slug);
  box.delete(slug);
  return item;
}
