// Finding marks laid over a photo: text, dates and small logos. Pure functions on pixels.
//
// A mark added on top of a photo is made of thin strokes, all of one colour, clearly lighter or
// darker than what is right around them, and often near an edge or a corner. We look for exactly
// that: a "top-hat" filter keeps thin bright (or dark) strokes, the strokes are grouped into lines
// of similar-sized shapes, and each group is scored on how much it looks like an added mark.

import { dilate, type Bounds, type Rgba } from "./inpaint";

export type Found = { box: Bounds; score: number; polarity: "light" | "dark" };

function luminance(img: Rgba) {
  const n = img.width * img.height, L = new Float32Array(n), d = img.data;
  for (let i = 0; i < n; i++) L[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  return L;
}

/** Running minimum or maximum over a (2r+1)-wide square, in two passes. */
function rank(src: Float32Array, w: number, h: number, r: number, max: boolean) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  const pick = max ? Math.max : Math.min;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let v = src[row + x];
      for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) v = pick(v, src[row + k]);
      tmp[row + x] = v;
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let v = tmp[y * w + x];
      for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) v = pick(v, tmp[k * w + x]);
      out[y * w + x] = v;
    }
  }
  return out;
}

/** How much each pixel stands out as part of a thin light (or dark) stroke, 0 if not. */
export function topHat(L: Float32Array, w: number, h: number, r: number, light: boolean) {
  const out = new Float32Array(L.length);
  if (light) {
    const opened = rank(rank(L, w, h, r, false), w, h, r, true);
    for (let i = 0; i < L.length; i++) out[i] = L[i] - opened[i];
  } else {
    const closed = rank(rank(L, w, h, r, true), w, h, r, false);
    for (let i = 0; i < L.length; i++) out[i] = closed[i] - L[i];
  }
  return out;
}

type Comp = { x0: number; y0: number; x1: number; y1: number; n: number; edge: number; r: number; g: number; b: number; rr: number; gg: number; bb: number; t: number };

function components(bin: Uint8Array, img: Rgba, th: Float32Array): Comp[] {
  const { width: w, height: h, data: d } = img;
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  const out: Comp[] = [];
  for (let s = 0; s < w * h; s++) {
    if (!bin[s] || seen[s]) continue;
    const c: Comp = { x0: w, y0: h, x1: 0, y1: 0, n: 0, edge: 0, r: 0, g: 0, b: 0, rr: 0, gg: 0, bb: 0, t: 0 };
    let top = 0;
    stack[top++] = s;
    seen[s] = 1;
    while (top) {
      const p = stack[--top];
      const x = p % w, y = (p - x) / w;
      c.n++;
      if (x < c.x0) c.x0 = x;
      if (x > c.x1) c.x1 = x;
      if (y < c.y0) c.y0 = y;
      if (y > c.y1) c.y1 = y;
      const R = d[p * 4], G = d[p * 4 + 1], B = d[p * 4 + 2];
      c.r += R; c.g += G; c.b += B; c.rr += R * R; c.gg += G * G; c.bb += B * B; c.t += th[p];
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !bin[p - 1] || !bin[p + 1] || !bin[p - w] || !bin[p + w]) c.edge++;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          const q = yy * w + xx;
          if (bin[q] && !seen[q]) { seen[q] = 1; stack[top++] = q; }
        }
      }
    }
    out.push(c);
  }
  return out;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Strokes of one polarity, grouped and scored. */
function findPolarity(img: Rgba, L: Float32Array, r: number, light: boolean): Found[] {
  const { width: W, height: H } = img;
  const th = topHat(L, W, H, r, light);
  let sum = 0, sq = 0;
  for (let i = 0; i < th.length; i++) { sum += th[i]; sq += th[i] * th[i]; }
  const mean = sum / th.length, std = Math.sqrt(Math.max(0, sq / th.length - mean * mean));
  const t = Math.max(24, Math.min(40, mean + 3 * std));
  const bin = new Uint8Array(th.length);
  for (let i = 0; i < th.length; i++) bin[i] = th[i] > t ? 1 : 0;

  const comps = components(bin, img, th).filter((c) => {
    const cw = c.x1 - c.x0 + 1, ch = c.y1 - c.y0 + 1;
    return c.n >= 4 && cw < W * 0.3 && ch < H * 0.3 && ch >= 3;
  });
  if (!comps.length) return [];

  // Group shapes of similar height that sit side by side, like the letters of a line.
  const parent = comps.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const order = comps.map((_, i) => i).sort((a, b) => comps[a].x0 - comps[b].x0);
  for (let ai = 0; ai < order.length; ai++) {
    const a = comps[order[ai]];
    const ha = a.y1 - a.y0 + 1;
    for (let bi = ai + 1; bi < order.length; bi++) {
      const b = comps[order[bi]];
      const hb = b.y1 - b.y0 + 1;
      const gap = Math.max(ha, hb) * 1.2;
      if (b.x0 > a.x1 + gap) break;
      const ratio = ha / hb;
      if (ratio < 0.35 || ratio > 2.8) continue;
      const overlap = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      if (overlap < Math.min(ha, hb) * 0.4) continue;
      parent[find(order[ai])] = find(order[bi]);
    }
  }
  const groups = new Map<number, Comp[]>();
  comps.forEach((c, i) => {
    const k = find(i);
    const g = groups.get(k);
    if (g) g.push(c); else groups.set(k, [c]);
  });

  const found: Found[] = [];
  for (const g of groups.values()) {
    const box = { x0: W, y0: H, x1: 0, y1: 0 };
    let n = 0, R = 0, G = 0, B = 0, RR = 0, GG = 0, BB = 0, T = 0;
    for (const c of g) {
      box.x0 = Math.min(box.x0, c.x0); box.y0 = Math.min(box.y0, c.y0);
      box.x1 = Math.max(box.x1, c.x1 + 1); box.y1 = Math.max(box.y1, c.y1 + 1);
      n += c.n; R += c.r; G += c.g; B += c.b; RR += c.rr; GG += c.gg; BB += c.bb; T += c.t;
    }
    const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
    const area = bw * bh;
    if (area > W * H * 0.2 || bw < 6) continue;
    const variance = (RR / n - (R / n) ** 2 + GG / n - (G / n) ** 2 + BB / n - (B / n) ** 2) / 3;
    const colourStd = Math.sqrt(Math.max(0, variance));
    const density = n / area;
    const letters = g.length;
    const textLike = letters >= 3 ? 1 : letters === 2 ? 0.6 : 0.35;
    const uniform = clamp01(1 - (colourStd - 10) / 40);
    const contrast = clamp01((T / n - 12) / 40);
    const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
    const edge = 1 - Math.min(cx, W - cx, cy, H - cy) / (Math.min(W, H) / 2);
    const place = 0.45 + 0.55 * clamp01(edge);
    const shape = bw / bh >= 1.6 ? 1 : 0.7;
    const fill = density < 0.05 || density > 0.75 ? 0.5 : 1;
    // A big crowd of shapes is a texture (leaves, grass, gravel), not a mark.
    const crowd = letters > 60 ? 0.2 : 1;
    // Letters share a top or a bottom line; random shapes don't.
    let align = 0.7;
    if (letters >= 3) {
      const mad = (v: number[]) => {
        const s = [...v].sort((a, b) => a - b), m = s[s.length >> 1];
        const dev = s.map((x) => Math.abs(x - m)).sort((a, b) => a - b);
        return dev[dev.length >> 1];
      };
      const spread = Math.min(mad(g.map((c) => c.y1)), mad(g.map((c) => c.y0))) / bh;
      align = clamp01(1.3 - spread * 4);
    }
    // An added mark stands out from what is right around it; texture is the same all over.
    const pad = Math.max(4, Math.round(bh));
    let ring = 0, ringOn = 0, ringT = 0;
    for (let y = Math.max(0, box.y0 - pad); y < Math.min(H, box.y1 + pad); y++) {
      for (let x = Math.max(0, box.x0 - pad); x < Math.min(W, box.x1 + pad); x++) {
        if (x >= box.x0 && x < box.x1 && y >= box.y0 && y < box.y1) continue;
        ring++;
        const i = y * W + x;
        if (bin[i]) { ringOn++; ringT += th[i]; }
      }
    }
    const ringDensity = ring ? ringOn / ring : 0;
    const dominance = ringOn ? clamp01((T / n - ringT / ringOn) / 25) : 1;
    const isolated = ringDensity < 0.01 ? 1 : clamp01(Math.max(dominance, 1 - ringDensity * 12));
    // Added marks are more often light than dark; dark thin lines are common in photos (gaps, shadows).
    const tone = light ? 1 : 0.75;
    // Letters are drawn with one pen: their strokes all have about the same width.
    let steady = 0.8;
    if (letters >= 3) {
      const widths = g.map((c) => (2 * c.n) / Math.max(1, c.edge));
      const m = widths.reduce((a, b) => a + b, 0) / widths.length;
      const sd = Math.sqrt(widths.reduce((a, b) => a + (b - m) ** 2, 0) / widths.length);
      steady = clamp01(1.3 - (sd / m) * 2.5);
    }
    const score = textLike * uniform * contrast * place * shape * fill * crowd * align * isolated * tone * steady;
    if (score >= 0.05) found.push({ box, score, polarity: light ? "light" : "dark" });
  }
  return found;
}

const MIN_SCORE = 0.3;
const area = (b: Bounds) => (b.x1 - b.x0) * (b.y1 - b.y0);
const contains = (a: Bounds, b: Bounds, m = 3) => a.x0 - m <= b.x0 && a.y0 - m <= b.y0 && a.x1 + m >= b.x1 && a.y1 + m >= b.y1;
const overlap = (a: Bounds, b: Bounds) => {
  const ix = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), iy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return ix > 0 && iy > 0 ? (ix * iy) / Math.min(area(a), area(b)) : 0;
};

/** Likely marks, best first, in the picture's pixels. Works best on a copy about 1200 pixels wide. */
export function detectMarks(img: Rgba, max = 5): Found[] {
  const { width: W, height: H } = img;
  const L = luminance(img);
  const r = Math.max(3, Math.round(Math.max(W, H) / 220));
  const candidates = [...findPolarity(img, L, r, true), ...findPolarity(img, L, r, false)].sort((a, b) => b.score - a.score);
  const strong = candidates.filter((c) => c.score >= MIN_SCORE);
  if (!strong.length) return [];
  // The holes inside letters (or between them) look like strokes of the other tone. When a find
  // sits inside a group of the other tone, that group is the mark itself: take it instead.
  const picked = strong.map((f) => {
    const outer = candidates
      .filter((c) => c.polarity !== f.polarity && c.score >= f.score * 0.25 && contains(c.box, f.box) && area(c.box) > area(f.box) * 1.2)
      .sort((a, b) => area(b.box) - area(a.box))[0];
    return outer ? { ...outer, score: f.score } : f;
  });
  const best = picked[0].score;
  const out: Found[] = [];
  for (const f of picked) {
    if (f.score < best * 0.5 || out.length >= max) break;
    const i = out.findIndex((o) => overlap(o.box, f.box) > 0.5);
    if (i < 0) out.push(f);
    else if (area(f.box) > area(out[i].box) * 1.3 && f.score >= out[i].score * 0.8) out[i] = f;
  }
  return out;
}

function otsu(values: Float32Array, count: number) {
  const hist = new Float64Array(256);
  for (let i = 0; i < count; i++) hist[Math.max(0, Math.min(255, Math.round(values[i])))]++;
  let total = 0, sumAll = 0;
  for (let i = 0; i < 256; i++) { total += hist[i]; sumAll += i * hist[i]; }
  let wB = 0, sumB = 0, best = 0, at = 0;
  for (let i = 0; i < 256; i++) {
    wB += hist[i];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += i * hist[i];
    const mB = sumB / wB, mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; at = i; }
  }
  return at;
}

/**
 * The exact pixels of a mark inside a part of the full-size picture: its strokes, a soft shadow
 * if it has one, and a small margin for the blurred edges. One byte per pixel, 1 where to fill.
 */
export function strokeMask(img: Rgba, polarity: "light" | "dark", strokeRadius: number, grow = 2): Uint8Array {
  const { width: w, height: h } = img;
  const L = luminance(img);
  const r = Math.max(2, Math.round(strokeRadius));
  const main = topHat(L, w, h, r, polarity === "light");
  const t = Math.max(12, otsu(main, main.length));
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < mask.length; i++) mask[i] = main[i] > t ? 1 : 0;
  // A drop shadow: strokes of the other polarity hugging the mark, and darker (or lighter) than the
  // background, so the background seen through a letter's holes is not taken for a shadow.
  const rest: number[] = [];
  for (let i = 0; i < mask.length; i += 3) if (!mask[i]) rest.push(L[i]);
  rest.sort((a, b) => a - b);
  const bg = rest.length ? rest[rest.length >> 1] : 128;
  const other = topHat(L, w, h, r, polarity !== "light");
  const near = dilate(mask, w, h, Math.max(3, r));
  const t2 = Math.max(18, otsu(other, other.length));
  for (let i = 0; i < mask.length; i++) {
    if (!near[i] || other[i] <= t2) continue;
    if (polarity === "light" ? L[i] < bg - 15 : L[i] > bg + 15) mask[i] = 1;
  }
  return dilate(mask, w, h, grow);
}

/** Pixels of about the same colour as the one clicked, connected to it (a "magic wand"). */
export function similarRegion(img: Rgba, sx: number, sy: number, tolerance: number): Uint8Array {
  const { width: w, height: h, data: d } = img;
  const out = new Uint8Array(w * h);
  const s = (sy * w + sx) * 4;
  const R = d[s], G = d[s + 1], B = d[s + 2];
  const t2 = tolerance * tolerance * 3;
  const stack = [sy * w + sx];
  out[sy * w + sx] = 1;
  while (stack.length) {
    const p = stack.pop()!;
    const x = p % w, y = (p - x) / w;
    const next = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
    for (const q of next) {
      if (q < 0 || out[q]) continue;
      const dr = d[q * 4] - R, dg = d[q * 4 + 1] - G, db = d[q * 4 + 2] - B;
      if (dr * dr + dg * dg + db * db <= t2) { out[q] = 1; stack.push(q); }
    }
  }
  return out;
}
