// Rectangles marked on a picture or a video, in fractions of its size (0 to 1),
// so the same marks fit the preview, the full-size photo and every video frame.

import { applyTelea, dilate, maskBounds, planTelea, type Bounds } from "./inpaint";

export type Area = { id: string; x: number; y: number; w: number; h: number };
export type CleanMode = "fill" | "blur";

export const MIN_AREA = 0.01;

export function clampArea(a: Area): Area {
  const w = Math.min(1, Math.max(MIN_AREA, a.w)), h = Math.min(1, Math.max(MIN_AREA, a.h));
  return { ...a, w, h, x: Math.min(1 - w, Math.max(0, a.x)), y: Math.min(1 - h, Math.max(0, a.y)) };
}

/** An area in pixels of a W × H picture, rounded outwards. */
export function areaPx(a: Area, W: number, H: number): Bounds {
  return {
    x0: Math.max(0, Math.floor(a.x * W)), y0: Math.max(0, Math.floor(a.y * H)),
    x1: Math.min(W, Math.ceil((a.x + a.w) * W)), y1: Math.min(H, Math.ceil((a.y + a.h) * H)),
  };
}

export function areasMask(areas: Area[], W: number, H: number): Uint8Array {
  const m = new Uint8Array(W * H);
  for (const a of areas) {
    const b = areaPx(a, W, H);
    for (let y = b.y0; y < b.y1; y++) m.fill(1, y * W + b.x0, y * W + b.x1);
  }
  return m;
}

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/**
 * Prepares the work for one frame size, then cleans any number of frames of that size, in place.
 * "fill" rebuilds the area from its edges; "blur" smears it so nothing can be read.
 */
export function makeCleaner(W: number, H: number, areas: Area[], mode: CleanMode): (g: Ctx) => void {
  if (!areas.length) return () => {};
  if (mode === "fill") {
    const RADIUS = 5;
    const mask = dilate(areasMask(areas, W, H), W, H, 1);
    const b = maskBounds(mask, W, H);
    if (!b) return () => {};
    const r: Bounds = { x0: Math.max(0, b.x0 - RADIUS - 1), y0: Math.max(0, b.y0 - RADIUS - 1), x1: Math.min(W, b.x1 + RADIUS + 1), y1: Math.min(H, b.y1 + RADIUS + 1) };
    const w = r.x1 - r.x0, h = r.y1 - r.y0;
    const part = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) part.set(mask.subarray((r.y0 + y) * W + r.x0, (r.y0 + y) * W + r.x1), y * w);
    const plan = planTelea(part, w, h, RADIUS);
    return (g) => {
      const img = g.getImageData(r.x0, r.y0, w, h);
      applyTelea(plan, img.data);
      g.putImageData(img, r.x0, r.y0);
    };
  }
  const boxes = areas.map((a) => areaPx(a, W, H)).filter((b) => b.x1 > b.x0 && b.y1 > b.y0);
  const small = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(1, 1) : document.createElement("canvas");
  const sg = small.getContext("2d") as Ctx;
  return (g) => {
    for (const b of boxes) {
      const w = b.x1 - b.x0, h = b.y1 - b.y0;
      // Down to a few pixels and back up again, smoothed: a strong blur that works in every browser.
      const f = Math.max(12, Math.round(Math.min(w, h) / 3));
      small.width = Math.max(1, Math.round(w / f));
      small.height = Math.max(1, Math.round(h / f));
      sg.imageSmoothingEnabled = true;
      sg.imageSmoothingQuality = "high";
      sg.drawImage(g.canvas, b.x0, b.y0, w, h, 0, 0, small.width, small.height);
      g.save();
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = "high";
      g.drawImage(small, 0, 0, small.width, small.height, b.x0, b.y0, w, h);
      g.restore();
    }
  };
}
