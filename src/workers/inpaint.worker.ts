/// <reference lib="webworker" />
// Fills marked areas of a picture away from the page, so a big fill never freezes the tab.

import { fillMarked } from "../lib/inpaint";

type In = { data: Uint8ClampedArray; width: number; height: number; mask: Uint8Array; method?: "patch" | "smooth" };

const post = (m: unknown, transfer: Transferable[] = []) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m, transfer);

self.onmessage = (e: MessageEvent<{ id: number; type: string; payload: In }>) => {
  const { id, payload } = e.data;
  try {
    const img = { data: payload.data, width: payload.width, height: payload.height };
    fillMarked(img, payload.mask, { method: payload.method, onProgress: (p) => post({ id, progress: p }) });
    post({ id, result: { data: img.data } }, [img.data.buffer]);
  } catch (err) {
    post({ id, error: { code: "unknown", message: (err as Error).message } });
  }
};
