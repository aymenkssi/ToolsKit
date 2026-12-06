"use client";

import { useEffect, useRef } from "react";
import { fromFiles, take } from "./handoff";
import { takeFor } from "./inbox";

export type Incoming = { files: File[]; text?: string };

/**
 * Calls `onReceive` once if this tool was opened with something to work on:
 * a drop on the home page (kept in memory during client navigation), or a
 * ?from= handoff from another tool's "Next" row (kept in IndexedDB).
 * The parameter is removed from the address bar so a reload starts clean.
 */
export function useIncoming(slug: string, onReceive: (item: Incoming) => void) {
  const done = useRef(false);
  const cb = useRef(onReceive);
  useEffect(() => {
    cb.current = onReceive;
  });
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const local = takeFor(slug);
    if (local && (local.files?.length || local.text)) {
      cb.current({ files: local.files ?? [], text: local.text });
      return;
    }
    const url = new URL(window.location.href);
    const id = url.searchParams.get("from");
    if (!id) return;
    url.searchParams.delete("from");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    void take(id, slug).then((p) => {
      if (p && (p.files?.length || p.text)) cb.current({ files: fromFiles(p.files), text: p.text });
    });
  }, [slug]);
}
