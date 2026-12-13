// Finding marks laid over a photo: text, dates and small logos. Pure functions on pixels.
//
// A mark added on top of a photo is made of thin strokes, all of one colour, clearly lighter or
// darker than what is right around them, and often near an edge or a corner. We look for exactly
// that: a "top-hat" filter keeps thin bright (or dark) strokes, the strokes are grouped into lines
// of similar-sized shapes, and each group is scored on how much it looks like an added mark.

import { dilate, type Bounds, type Rgba } from "./inpaint";

export type Found = {
  box: Bounds;
  score: number;
  polarity: "light" | "dark";
  /** Letters read in the strokes, once checked: higher when the polarity is the right one. */
  read?: number;
  terms?: Record<string, number>;
};

function luminance(img: Rgba) {
  const n = img.width * img.height, L = new Float32Array(n), d = img.data;
  for (let i = 0; i < n; i++) L[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  return L;
}

/** Running minimum or maximum over a line of `n` values, window 2r+1 (van Herk / Gil-Werman: O(1) per value). */
function rank1d(src: Float32Array, dst: Float32Array, off: number, step: number, n: number, r: number, max: boolean, f: Float32Array, b: Float32Array) {
  const k = 2 * r + 1;
  const pick = max ? (a: number, c: number) => (a > c ? a : c) : (a: number, c: number) => (a < c ? a : c);
  const fill = max ? -Infinity : Infinity;
  // Padded line: r blanks on each side, so windows at the ends only see real values.
  const len = n + 2 * r;
  const at = (i: number) => (i < r || i >= n + r ? fill : src[off + (i - r) * step]);
  for (let i = 0; i < len; i++) f[i] = i % k === 0 ? at(i) : pick(f[i - 1], at(i));
  for (let i = len - 1; i >= 0; i--) b[i] = i === len - 1 || (i + 1) % k === 0 ? at(i) : pick(b[i + 1], at(i));
  for (let x = 0; x < n; x++) dst[off + x * step] = pick(b[x], f[x + 2 * r]);
}

/** Running minimum or maximum over a (2r+1)-wide square, in two passes. */
function rank(src: Float32Array, w: number, h: number, r: number, max: boolean) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  const f = new Float32Array(Math.max(w, h) + 2 * r), b = new Float32Array(Math.max(w, h) + 2 * r);
  for (let y = 0; y < h; y++) rank1d(src, tmp, y * w, 1, w, r, max, f, b);
  for (let x = 0; x < w; x++) rank1d(tmp, out, x, w, h, r, max, f, b);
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

type Comp = { x0: number; y0: number; x1: number; y1: number; n: number; edge: number; r: number; g: number; b: number; rr: number; gg: number; bb: number; t: number; k: number };

/** Connected shapes of `bin`. Colour is summed over the core of the strokes only (top-hat above `core`): their soft edges are half background. */
function components(bin: Uint8Array, img: Rgba, th: Float32Array, core: number): Comp[] {
  const { width: w, height: h, data: d } = img;
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  const out: Comp[] = [];
  for (let s = 0; s < w * h; s++) {
    if (!bin[s] || seen[s]) continue;
    const c: Comp = { x0: w, y0: h, x1: 0, y1: 0, n: 0, edge: 0, r: 0, g: 0, b: 0, rr: 0, gg: 0, bb: 0, t: 0, k: 0 };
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
      c.t += th[p];
      if (th[p] >= core) { c.k++; c.r += R; c.g += G; c.b += B; c.rr += R * R; c.gg += G * G; c.bb += B * B; }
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

const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[s.length >> 1]; };
const mad = (v: number[]) => { const m = median(v); return median(v.map((x) => Math.abs(x - m))); };
const cv = (v: number[]) => {
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  return m ? Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) / m : 1;
};

/**
 * Strokes of one polarity and one thickness, grouped into lines and scored on how much they look like
 * added text: letters of one pen width, on one line, standing out from what is around them.
 */
function findPolarity(img: Rgba, L: Float32Array, r: number, light: boolean): Found[] {
  const { width: W, height: H } = img;
  const th = topHat(L, W, H, r, light);
  // Faint marks only show at a low cut, and marks over busy ground only at a high one: try several.
  return [14, 22, 34, 50].flatMap((t) => groupsAt(img, th, r, light, t));
}

function groupsAt(img: Rgba, th: Float32Array, r: number, light: boolean, t: number): Found[] {
  const { width: W, height: H } = img;
  const bin = new Uint8Array(th.length);
  for (let i = 0; i < th.length; i++) bin[i] = th[i] > t ? 1 : 0;

  // Letters smaller than this are not readable, so not worth a mark; most tiny finds are texture.
  const minLetter = Math.max(5, Math.round(Math.max(W, H) / 220), r);
  const comps = components(bin, img, th, t * 1.6).filter((c) => {
    const cw = c.x1 - c.x0 + 1, ch = c.y1 - c.y0 + 1;
    return c.n >= 6 && cw < W * 0.3 && ch < H * 0.3 && (ch >= minLetter || cw >= minLetter * 1.5) && ch >= 3;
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
    let n = 0, k = 0, R = 0, G = 0, B = 0, RR = 0, GG = 0, BB = 0, T = 0;
    for (const c of g) {
      box.x0 = Math.min(box.x0, c.x0); box.y0 = Math.min(box.y0, c.y0);
      box.x1 = Math.max(box.x1, c.x1 + 1); box.y1 = Math.max(box.y1, c.y1 + 1);
      n += c.n; k += c.k; R += c.r; G += c.g; B += c.b; RR += c.rr; GG += c.gg; BB += c.bb; T += c.t;
    }
    const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
    const area = bw * bh;
    if (area > W * H * 0.2 || bw < 3 * minLetter || bh < minLetter * 1.6) continue;
    const letters = g.length;
    // The middle of the strokes is all one colour for an added mark (even a see-through one, over a
    // calm background); photo detail that happens to look thin changes colour along the way.
    const colourStd = k >= 4 ? Math.sqrt(Math.max(0, (RR / k - (R / k) ** 2 + GG / k - (G / k) ** 2 + BB / k - (B / k) ** 2) / 3)) : 40;
    const density = n / area;
    // Real marks are words: a name, a site, a date. Two or three shapes in a row happen by chance.
    const textLike = letters >= 7 ? 1 : letters >= 5 ? 0.85 : letters === 4 ? 0.6 : letters === 3 ? 0.4 : letters === 2 ? 0.2 : 0.1;
    // (A see-through mark takes on some of the colour behind it, so this only weighs a little.)
    const uniform = clamp01(1.25 - colourStd / 80);
    const contrast = clamp01((T / n - 10) / 30);
    const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
    const edge = 1 - Math.min(cx, W - cx, cy, H - cy) / (Math.min(W, H) / 2);
    const centred = Math.abs(cx - W / 2) < W * 0.08 ? 0.85 : 0; // centred marks are common too
    const place = 0.5 + 0.5 * Math.max(clamp01(edge), centred);
    const shape = bw / bh >= 2 ? 1 : bw / bh >= 1.2 ? 0.8 : 0.6;
    const fill = density < 0.06 || density > 0.7 ? 0.5 : 1;
    // A big crowd of shapes is a texture (leaves, grass, gravel), not a mark.
    const crowd = letters > 40 ? 0.3 : 1;
    // Letters share a bottom line (and mostly a top line); random shapes don't.
    let align = 0.6;
    if (letters >= 3) {
      const spread = Math.min(mad(g.map((c) => c.y1)), mad(g.map((c) => c.y0))) / bh;
      align = clamp01(1.25 - spread * 5);
    }
    // Letters are drawn with one pen: their strokes all have about the same width, and similar height.
    let steady = 0.7;
    if (letters >= 3) {
      const widths = g.map((c) => (2 * c.n) / Math.max(1, c.edge));
      const heights = g.map((c) => c.y1 - c.y0 + 1);
      steady = clamp01(1.3 - cv(widths) * 2.2) * clamp01(1.25 - cv(heights) * 0.8);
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
    const isolated = ringDensity < 0.01 ? 1 : clamp01(Math.max(dominance, 1 - ringDensity * 10));
    const tone = light ? 1 : 0.85;
    const score = textLike * uniform * contrast * place * shape * fill * crowd * align * isolated * tone * steady;
    if (score >= 0.05) found.push({ box, score, polarity: light ? "light" : "dark", terms: { r, letters, textLike, uniform, contrast, place, shape, fill, crowd, align, isolated, tone, steady, colourStd, density, t } });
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

/**
 * Places worth a closer look, best first, without repeats: more than are kept in the end. Each is
 * checked by reading it (see `textViews`): a real mark is almost always a word, a name or a date.
 */
export function detectCandidates(img: Rgba, max = 10, minScore = 0.12, bigToo = true): Found[] {
  const all = searchScales(img, bigToo).sort((a, b) => b.score - a.score);
  const out: Found[] = [];
  for (const c of all) {
    if (c.score < minScore || out.length >= max) break;
    // The same place in the other polarity is kept: which one is the mark is settled by reading.
    if (out.some((o) => o.polarity === c.polarity && overlap(o.box, c.box) > 0.6)) continue;
    out.push(c);
  }
  return out;
}

/**
 * Two pictures of a candidate made for reading it: its strokes in black on white, and its greys
 * stretched with the strokes dark. Letters come out about 40 pixels tall, which suits the reader.
 */
export function textViews(img: Rgba, f: Found): Rgba[] {
  const { width: W, height: H } = img;
  const bh = f.box.y1 - f.box.y0, pad = Math.round(bh * 0.4) + 2;
  const at = { x0: Math.max(0, f.box.x0 - pad), y0: Math.max(0, f.box.y0 - pad), x1: Math.min(W, f.box.x1 + pad), y1: Math.min(H, f.box.y1 + pad) };
  const w = at.x1 - at.x0, h = at.y1 - at.y0;
  const part = { data: new Uint8ClampedArray(w * h * 4), width: w, height: h };
  for (let y = 0; y < h; y++) part.data.set(img.data.subarray(((at.y0 + y) * W + at.x0) * 4, ((at.y0 + y) * W + at.x1) * 4), y * w * 4);
  const mask = strokeMask(part, f.polarity, f.terms?.r ?? Math.max(3, Math.round(Math.max(W, H) / 220)), 0);
  const lum = luminance(part);
  if (f.polarity === "light") for (let i = 0; i < lum.length; i++) lum[i] = 255 - lum[i];
  const sorted = Float32Array.from(lum).sort();
  const lo = sorted[Math.floor(sorted.length * 0.02)], hi = sorted[Math.floor(sorted.length * 0.98)];
  const k = Math.max(1, Math.min(4, Math.round(40 / Math.max(1, bh))));
  const view = (pix: (i: number) => number): Rgba => {
    const vw = w * k, vh = h * k, data = new Uint8ClampedArray(vw * vh * 4);
    for (let y = 0; y < vh; y++) for (let x = 0; x < vw; x++) {
      const v = pix(Math.floor(y / k) * w + Math.floor(x / k)), o = (y * vw + x) * 4;
      data[o] = data[o + 1] = data[o + 2] = v;
      data[o + 3] = 255;
    }
    return { data, width: vw, height: vh };
  };
  return [view((i) => (mask[i] ? 0 : 255)), view((i) => ((lum[i] - lo) / Math.max(1, hi - lo)) * 255)];
}

/** The checked marks to keep: one per place, the polarity that read best, at most `max`. */
export function pickMarks(list: Found[], max = 6): Found[] {
  const order = [...list].sort((a, b) => (b.read ?? 0) - (a.read ?? 0) || b.score - a.score);
  const out: Found[] = [];
  for (const f of order) {
    if (out.length >= max) break;
    if (!out.some((o) => overlap(o.box, f.box) > 0.5)) out.push(f);
  }
  return out;
}

/**
 * How many letters and digits of a reading are trusted: words read with confidence above 50.
 * (Measured on real photos: 4 such characters separate written marks from detail best.)
 */
export function trustedChars(words: { text: string; confidence: number }[]) {
  return words.filter((w) => w.confidence > 50).reduce((n, w) => n + w.text.replace(/[^\p{L}\p{N}]/gu, "").length, 0);
}

/** The picture shrunk by a whole factor, each pixel the average of a k×k square. */
function shrink(img: Rgba, k: number): Rgba {
  const w = Math.floor(img.width / k), h = Math.floor(img.height / k), out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) {
      const i = ((y * k + dy) * img.width + x * k + dx) * 4;
      r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2];
    }
    const o = (y * w + x) * 4, n = k * k;
    out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
  }
  return { data: out, width: w, height: h };
}

/**
 * Both kinds of mark: ordinary text at full size, and big letters across the middle on a copy
 * shrunk three times, where they become ordinary text. Boxes are in the picture's pixels.
 */
function searchScales(img: Rgba, bigToo = true): Found[] {
  const { width: W, height: H } = img;
  const r = Math.max(3, Math.round(Math.max(W, H) / 220));
  const out = [...findPolarity(img, luminance(img), r, true), ...findPolarity(img, luminance(img), r, false)];
  const K = 3;
  if (bigToo && Math.min(W, H) >= 60 * K) {
    const small = shrink(img, K);
    const Ls = luminance(small);
    const rs = Math.max(2, Math.round(r / K) + 1);
    for (const f of [...findPolarity(small, Ls, rs, true), ...findPolarity(small, Ls, rs, false)]) {
      const box = { x0: f.box.x0 * K, y0: f.box.y0 * K, x1: Math.min(W, f.box.x1 * K), y1: Math.min(H, f.box.y1 * K) };
      // Big marks only: small text is already looked for at full size.
      if (box.y1 - box.y0 < r * 8) continue;
      out.push({ ...f, box, terms: { ...f.terms, r: rs * K } });
    }
  }
  return out;
}

/**
 * The picture turned `deg` degrees clockwise, on a canvas just big enough, the corners filled with
 * `fill`. Nearest pixel: this is only for looking, not for keeping.
 */
export function rotateRgba(img: Rgba, deg: number, fill: [number, number, number]): Rgba {
  const { width: W, height: H, data } = img;
  const t = (deg * Math.PI) / 180, cos = Math.cos(t), sin = Math.sin(t);
  const w = Math.ceil(Math.abs(W * cos) + Math.abs(H * sin)), h = Math.ceil(Math.abs(W * sin) + Math.abs(H * cos));
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const dy = y + 0.5 - h / 2;
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - w / 2;
      const sx = Math.floor(cos * dx + sin * dy + W / 2), sy = Math.floor(-sin * dx + cos * dy + H / 2);
      const o = (y * w + x) * 4;
      if (sx >= 0 && sy >= 0 && sx < W && sy < H) {
        const i = (sy * W + sx) * 4;
        out[o] = data[i]; out[o + 1] = data[i + 1]; out[o + 2] = data[i + 2];
      } else {
        out[o] = fill[0]; out[o + 1] = fill[1]; out[o + 2] = fill[2];
      }
      out[o + 3] = 255;
    }
  }
  return { data: out, width: w, height: h };
}

/** The picture's average colour. */
export function meanColour(img: Rgba): [number, number, number] {
  let r = 0, g = 0, b = 0;
  const n = img.width * img.height;
  for (let i = 0; i < n; i++) { r += img.data[i * 4]; g += img.data[i * 4 + 1]; b += img.data[i * 4 + 2]; }
  return [r / n, g / n, b / n].map(Math.round) as [number, number, number];
}

/**
 * The slant of words written across the picture at an angle, often repeated all over it, in degrees
 * clockwise to turn the picture by so they lie flat; 0 when no slanted writing stands out. Works on
 * a small copy (about 640 pixels wide): the words of such marks are big.
 */
export function findTilt(img: Rgba): number {
  const fill = meanColour(img);
  const strength = (deg: number) => {
    const c = detectCandidates(deg ? rotateRgba(img, deg, fill) : img, 8, 0.12, false);
    return c.slice(0, 5).reduce((s, f) => s + f.score, 0);
  };
  const flat = strength(0);
  let best = 0, bestScore = 0;
  for (const deg of [-45, -35, -25, 25, 35, 45]) {
    const v = strength(deg);
    if (v > bestScore) { best = deg; bestScore = v; }
  }
  for (const deg of [best - 5, best + 5]) {
    const v = strength(deg);
    if (v > bestScore) { best = deg; bestScore = v; }
  }
  // Several letter-like lines, clearly more of them than with the picture as it is.
  return bestScore >= 2 && bestScore >= flat * 1.6 ? best : 0;
}

/** Likely marks, best first, in the picture's pixels. Works best on a copy about 1200 pixels wide. */
export function detectMarks(img: Rgba, max = 5): Found[] {
  const candidates = searchScales(img).sort((a, b) => b.score - a.score);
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
export function strokeMask(img: Rgba, polarity: "light" | "dark", strokeRadius: number, grow = 2, seed?: Bounds): Uint8Array {
  const { width: w, height: h } = img;
  const L = luminance(img);
  const r = Math.max(2, Math.round(strokeRadius));
  const main = topHat(L, w, h, r, polarity === "light");
  const t = Math.max(12, otsu(main, main.length));
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < mask.length; i++) mask[i] = main[i] > t ? 1 : 0;
  if (seed) keepLine(mask, w, h, seed);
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

/**
 * Keeps only the shapes of `mask` that make up the mark found in `seed`: those touching it, then,
 * step by step, those on the same line just beside them (the rest of a name, a logo's symbol).
 * Photo detail further away or off the line is dropped.
 */
function keepLine(mask: Uint8Array, w: number, h: number, seed: Bounds) {
  const label = new Int32Array(w * h).fill(-1);
  const boxes: Bounds[] = [];
  const stack: number[] = [];
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || label[s] >= 0) continue;
    const id = boxes.length, b = { x0: w, y0: h, x1: 0, y1: 0 };
    label[s] = id;
    stack.push(s);
    while (stack.length) {
      const p = stack.pop()!, x = p % w, y = (p - x) / w;
      if (x < b.x0) b.x0 = x;
      if (x + 1 > b.x1) b.x1 = x + 1;
      if (y < b.y0) b.y0 = y;
      if (y + 1 > b.y1) b.y1 = y + 1;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const q = yy * w + xx;
        if (mask[q] && label[q] < 0) { label[q] = id; stack.push(q); }
      }
    }
    boxes.push(b);
  }
  const keep = boxes.map((b) => b.x1 > seed.x0 && b.x0 < seed.x1 && b.y1 > seed.y0 && b.y0 < seed.y1);
  const line = { ...seed };
  for (let changed = true; changed; ) {
    changed = false;
    const lh = line.y1 - line.y0;
    boxes.forEach((b, i) => {
      if (keep[i]) return;
      const bh = b.y1 - b.y0;
      const over = Math.min(b.y1, line.y1) - Math.max(b.y0, line.y0);
      const gap = Math.max(line.x0 - b.x1, b.x0 - line.x1, 0);
      if (bh <= lh * 3 && over >= Math.min(bh, lh) * 0.4 && gap <= lh * 1.2) {
        keep[i] = true;
        changed = true;
        line.x0 = Math.min(line.x0, b.x0); line.x1 = Math.max(line.x1, b.x1);
      }
    });
  }
  for (let i = 0; i < mask.length; i++) if (mask[i] && !keep[label[i]]) mask[i] = 0;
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
