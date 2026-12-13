/// <reference lib="webworker" />
// Picture work that can take a moment, away from the page: filling marked areas, finding marks,
// and selecting a mark by its colour.

import { dilate, fillMarked } from "../lib/inpaint";
import { detectCandidates, detectMarks, findTilt, similarRegion, strokeMask, textViews } from "../lib/watermark-detect";

type Pixels = { data: Uint8ClampedArray; width: number; height: number };
type FillIn = Pixels & { mask: Uint8Array; method?: "patch" | "smooth" };
type RefineIn = Pixels & { polarity: "light" | "dark"; radius: number; grow: number; seed?: { x0: number; y0: number; x1: number; y1: number } };
type WandIn = Pixels & { x: number; y: number; tolerance: number; grow: number };

const post = (m: unknown, transfer: Transferable[] = []) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m, transfer);

self.onmessage = (e: MessageEvent<{ id: number; type: string; payload: unknown }>) => {
  const { id, type, payload } = e.data;
  try {
    if (type === "fill") {
      const p = payload as FillIn;
      const img = { data: p.data, width: p.width, height: p.height };
      fillMarked(img, p.mask, { method: p.method, onProgress: (v) => post({ id, progress: v }) });
      post({ id, result: { data: img.data } }, [img.data.buffer]);
    } else if (type === "detect") {
      post({ id, result: detectMarks(payload as Pixels) });
    } else if (type === "candidates") {
      // Places that may be marks, each with two pictures of it for the text reader.
      const img = payload as Pixels & { max?: number };
      const found = detectCandidates(img, img.max);
      const views = found.map((f) => textViews(img, f));
      post({ id, result: { found, views } }, views.flatMap((v) => v.map((x) => x.data.buffer)));
    } else if (type === "tilt") {
      // The slant of text repeated across the picture, in degrees (0 when there is none).
      post({ id, result: findTilt(payload as Pixels) });
    } else if (type === "refine") {
      const p = payload as RefineIn;
      const mask = strokeMask(p, p.polarity, p.radius, p.grow, p.seed);
      post({ id, result: mask }, [mask.buffer]);
    } else if (type === "wand") {
      const p = payload as WandIn;
      const mask = dilate(similarRegion(p, p.x, p.y, p.tolerance), p.width, p.height, p.grow);
      post({ id, result: mask }, [mask.buffer]);
    }
  } catch (err) {
    post({ id, error: { code: "unknown", message: (err as Error).message } });
  }
};
