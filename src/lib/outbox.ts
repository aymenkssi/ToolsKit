"use client";

// The current result of the tool on screen, so the "Next" row under the
// workbench can hand it to another tool. One tool is on screen at a time.

import { useSyncExternalStore } from "react";
import { trackToolUse } from "./track";

export type Output = { slug: string; files?: File[]; text?: string };

let current: Output | null = null;
const listeners = new Set<() => void>();

/** A workbench calls this when it has a result, and with null when it no longer does. */
export function publishOutput(slug: string, out: Omit<Output, "slug"> | null) {
  const next = out && (out.files?.length || out.text) ? { slug, ...out } : null;
  if (!next && current?.slug !== slug) return;
  if (next) trackToolUse(slug);
  current = next;
  listeners.forEach((l) => l());
}

export function useOutput(slug: string) {
  const v = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
  return v?.slug === slug ? v : null;
}
