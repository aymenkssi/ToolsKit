import { describe, expect, it } from "vitest";
import { detectCandidates, detectMarks, findTilt, pickMarks, rotateRgba, similarRegion, strokeMask, textViews, trustedChars, type Found } from "../watermark-detect";
import { cropRgba, type Rgba } from "../inpaint";

// A pretend photo: sky gradient with noise, a patch of mottled foliage, and blocky letters
// blended on top in white at 70 %, like a watermark.
function photo(withMark: boolean, ink = 255): { img: Rgba; mark: { x0: number; y0: number; x1: number; y1: number } } {
  const W = 900, H = 600;
  const data = new Uint8ClampedArray(W * H * 4);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, n = (rnd() - 0.5) * 16;
    data[i] = 90 + y * 0.15 + n; data[i + 1] = 140 + y * 0.12 + n; data[i + 2] = 200 - y * 0.1 + n; data[i + 3] = 255;
  }
  // Foliage: many blobs of varied greens and browns.
  for (let k = 0; k < 2500; k++) {
    const cx = 450 + Math.floor(rnd() * 400), cy = 250 + Math.floor(rnd() * 300), rr = 2 + Math.floor(rnd() * 5);
    const col = [40 + rnd() * 80, 80 + rnd() * 100, 20 + rnd() * 60];
    for (let y = cy - rr; y <= cy + rr; y++) for (let x = cx - rr; x <= cx + rr; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H || (x - cx) ** 2 + (y - cy) ** 2 > rr * rr) continue;
      const i = (y * W + x) * 4; data[i] = col[0]; data[i + 1] = col[1]; data[i + 2] = col[2];
    }
  }
  const mark = { x0: 40, y0: 530, x1: 40 + 7 * 22, y1: 556 };
  if (withMark) {
    const glyphs = ["E", "L", "H", "T", "U", "I", "F"];
    const bars: Record<string, number[][]> = {
      E: [[0, 0, 4, 26], [0, 0, 16, 4], [0, 11, 12, 4], [0, 22, 16, 4]], L: [[0, 0, 4, 26], [0, 22, 16, 4]],
      H: [[0, 0, 4, 26], [12, 0, 4, 26], [0, 11, 16, 4]], T: [[0, 0, 16, 4], [6, 0, 4, 26]],
      U: [[0, 0, 4, 26], [12, 0, 4, 26], [0, 22, 16, 4]], I: [[6, 0, 4, 26]], F: [[0, 0, 4, 26], [0, 0, 16, 4], [0, 11, 12, 4]],
    };
    glyphs.forEach((g, gi) => {
      for (const [bx, by, bw, bh] of bars[g]) for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const i = ((mark.y0 + by + y) * W + mark.x0 + gi * 22 + bx + x) * 4;
        for (let c = 0; c < 3; c++) data[i + c] = data[i + c] * 0.3 + ink * 0.7;
      }
    });
  }
  return { img: { data, width: W, height: H }, mark };
}

describe("watermark detection", () => {
  it("finds light letters in a corner and not the foliage", () => {
    const { img, mark } = photo(true);
    const found = detectMarks(img);
    expect(found.length).toBeGreaterThan(0);
    const b = found[0].box;
    expect(found[0].polarity).toBe("light");
    expect(b.x0).toBeLessThanOrEqual(mark.x0 + 2);
    expect(b.x1).toBeGreaterThanOrEqual(mark.x1 - 8);
    expect(b.y0).toBeLessThanOrEqual(mark.y0 + 2);
    expect(b.y1).toBeGreaterThanOrEqual(mark.y1 - 2);
    // Nothing found reaches into the foliage.
    for (const f of found) expect(f.box.x1 < 450 || f.box.y1 < 250).toBe(true);
  });

  it("finds dark letters as dark, not the sky between them", () => {
    const { img, mark } = photo(true, 10);
    const found = detectMarks(img);
    expect(found[0].polarity).toBe("dark");
    expect(found[0].box.x0).toBeLessThanOrEqual(mark.x0 + 2);
    expect(found[0].box.x1).toBeGreaterThanOrEqual(mark.x1 - 8);
  });

  it("finds nothing on the same photo without a mark", () => {
    expect(detectMarks(photo(false).img)).toEqual([]);
  });

  it("masks the strokes tightly, not the whole box", () => {
    const { img, mark } = photo(true);
    const area = { x0: mark.x0 - 10, y0: mark.y0 - 10, x1: mark.x1 + 10, y1: mark.y1 + 10 };
    const part = cropRgba(img, area);
    const m = strokeMask(part, "light", 4, 1);
    let on = 0;
    for (const v of m) on += v;
    const boxArea = part.width * part.height;
    expect(on).toBeGreaterThan(boxArea * 0.15);
    expect(on).toBeLessThan(boxArea * 0.7);
    // The middle of the E's top bar is marked; the gap inside the H is not.
    expect(m[(10 + 2) * part.width + 10 + 8]).toBe(1);
    expect(m[(10 + 6) * part.width + 10 + 44 + 8]).toBe(0);
  });

  it("selects a region of similar colour from a click", () => {
    const { img, mark } = photo(true);
    const r = similarRegion(img, mark.x0 + 1, mark.y0 + 1, 30);
    let on = 0;
    for (const v of r) on += v;
    expect(on).toBeGreaterThan(50);
    expect(on).toBeLessThan(3000);
  });

  it("offers the letters as a place to read, with pictures fit for reading", () => {
    const { img, mark } = photo(true);
    const cands = detectCandidates(img);
    const hit = cands.find((c) => c.polarity === "light" && c.box.x0 <= mark.x0 + 2 && c.box.x1 >= mark.x1 - 8);
    expect(hit).toBeTruthy();
    const [strokes, greys] = textViews(img, hit!);
    // The whole word with a margin, dark strokes on white.
    expect(strokes.width).toBeGreaterThan(mark.x1 - mark.x0);
    expect(greys.width).toBe(strokes.width);
    let dark = 0;
    for (let i = 0; i < strokes.data.length; i += 4) if (strokes.data[i] === 0) dark++;
    const share = dark / (strokes.width * strokes.height);
    expect(share).toBeGreaterThan(0.1);
    expect(share).toBeLessThan(0.6);
  });

  it("trusts only confident letters and keeps the best-read polarity of a place", () => {
    expect(trustedChars([{ text: "©Marie", confidence: 91 }, { text: "x;", confidence: 95 }, { text: "Laurent", confidence: 45 }, { text: "fr", confidence: 55 }])).toBe(8);
    const box = { x0: 10, y0: 10, x1: 110, y1: 30 };
    const light: Found = { box, score: 0.4, polarity: "light", read: 9 };
    const dark: Found = { box: { ...box, x1: 105 }, score: 0.6, polarity: "dark", read: 1 };
    const other: Found = { box: { x0: 400, y0: 10, x1: 480, y1: 30 }, score: 0.2, polarity: "light", read: 4 };
    expect(pickMarks([dark, other, light])).toEqual([light, other]);
  });

  it("turns a picture clockwise about its centre", () => {
    const img = { data: new Uint8ClampedArray(9 * 9 * 4), width: 9, height: 9 };
    img.data[(1 * 9 + 4) * 4] = 255; // a red dot above the centre
    const r = rotateRgba(img, 90, [0, 0, 0]);
    expect(r.width).toBe(9);
    expect(r.data[(4 * 9 + 7) * 4]).toBe(255); // now right of the centre
    expect(r.data[(1 * 9 + 4) * 4]).toBe(0);
  });

  it("measures the slant of a mark repeated across the photo, and finds none on a level one", () => {
    const { img } = photo(false);
    // Rows of the same word over the whole picture, as a tiled watermark does.
    const word = (x0: number, y0: number) => {
      const bars = [[0, 0, 4, 26], [0, 0, 16, 4], [0, 11, 12, 4], [0, 22, 16, 4]];
      for (let g = 0; g < 7; g++) for (const [bx, by, bw, bh] of bars) for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const px = x0 + g * 22 + bx + x, py = y0 + by + y;
        if (px < 0 || py < 0 || px >= img.width || py >= img.height) continue;
        const i = (py * img.width + px) * 4;
        for (let c = 0; c < 3; c++) img.data[i + c] = img.data[i + c] * 0.3 + 255 * 0.7;
      }
    };
    for (let y = 30; y < 600; y += 110) for (let x = 20 + (y % 220); x < 900; x += 260) word(x, y);
    expect(findTilt(img)).toBe(0);
    const slanted = rotateRgba(img, -35, [120, 150, 180]);
    expect(Math.abs(findTilt(slanted) - 35)).toBeLessThanOrEqual(5);
  }, 60000);
});
