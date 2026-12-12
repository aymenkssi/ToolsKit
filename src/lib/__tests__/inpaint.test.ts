import { describe, expect, it } from "vitest";
import { applyTelea, dilate, fillMarked, maskBounds, planTelea, type Rgba } from "../inpaint";

function picture(w: number, h: number, f: (x: number, y: number) => number): Rgba {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = f(x, y), i = (y * w + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = v;
    data[i + 3] = 255;
  }
  return { data, width: w, height: h };
}

function box(w: number, h: number, x0: number, y0: number, x1: number, y1: number) {
  const m = new Uint8Array(w * h);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) m[y * w + x] = 1;
  return m;
}

/** Mean difference from the clean picture inside the marked area. */
function error(img: Rgba, clean: Rgba, mask: Uint8Array) {
  let s = 0, n = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) { s += Math.abs(img.data[i * 4] - clean.data[i * 4]); n++; }
  return s / n;
}

function stamp(img: Rgba, mask: Uint8Array) {
  const out = { ...img, data: img.data.slice() };
  for (let i = 0; i < mask.length; i++) if (mask[i]) out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = 255;
  return out;
}

describe("inpaint", () => {
  it("finds and grows the marked area", () => {
    const m = box(20, 10, 5, 3, 8, 5);
    expect(maskBounds(m, 20, 10)).toEqual({ x0: 5, y0: 3, x1: 8, y1: 5 });
    expect(maskBounds(dilate(m, 20, 10, 2), 20, 10)).toEqual({ x0: 3, y0: 1, x1: 10, y1: 7 });
    expect(maskBounds(new Uint8Array(4), 2, 2)).toBeNull();
  });

  it("fills a smooth gradient smoothly", () => {
    const clean = picture(100, 60, (x) => (x * 255) / 99);
    const mask = box(100, 60, 40, 20, 60, 40);
    const img = stamp(clean, mask);
    applyTelea(planTelea(mask, 100, 60, 5), img.data);
    expect(error(img, clean, mask)).toBeLessThan(8);
  });

  it("rebuilds a texture by copying patches, and leaves the rest alone", () => {
    const clean = picture(160, 120, (x, y) => ((x >> 3) + (y >> 3)) % 2 ? 230 : 30);
    const mask = box(160, 120, 70, 50, 90, 66);
    const img = stamp(clean, mask);
    const changed = fillMarked(img, mask);
    expect(changed).toEqual({ x0: 70, y0: 50, x1: 90, y1: 66 });
    expect(error(img, clean, mask)).toBeLessThan(40);
    for (let i = 0; i < mask.length; i++) if (!mask[i]) expect(img.data[i * 4]).toBe(clean.data[i * 4]);
  });

  it("does nothing without marks", () => {
    const img = picture(10, 10, () => 100);
    expect(fillMarked(img, new Uint8Array(100))).toBeNull();
  });
});
