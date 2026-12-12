// Filling marked areas of a picture from what surrounds them. Pure functions on pixel arrays,
// so they run in a worker, on video frames, and in unit tests alike.
//
// Two methods:
// - "Telea" fast marching: fills from the edge inwards, each pixel a weighted average of its
//   known neighbours. Smooth, very fast, and its weights depend only on the mask, so a video
//   with a fixed logo computes them once and replays them on every frame.
// - Patch matching (coarse to fine): copies small patches of texture from the rest of the
//   picture, the way photo editors do "content-aware" fills. Slower, much better on texture.

export type Rgba = { data: Uint8ClampedArray; width: number; height: number };
export type Bounds = { x0: number; y0: number; x1: number; y1: number }; // x1, y1 exclusive

export function maskBounds(mask: Uint8Array, w: number, h: number): Bounds | null {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (mask[row + x]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x0, y0, x1: x1 + 1, y1: y1 + 1 };
}

/** Grows the marked area by `r` pixels in every direction (a square, in two passes). */
export function dilate(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  if (r <= 0) return mask.slice();
  const tmp = new Uint8Array(w * h);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let last = -Infinity;
    for (let x = 0; x < w; x++) if (mask[y * w + x]) last = x; else if (x - last <= r) tmp[y * w + x] = 1;
    for (let x = 0; x < w; x++) if (mask[y * w + x]) tmp[y * w + x] = 1;
    let next = Infinity;
    for (let x = w - 1; x >= 0; x--) if (mask[y * w + x]) next = x; else if (next - x <= r) tmp[y * w + x] = 1;
  }
  for (let x = 0; x < w; x++) {
    let last = -Infinity;
    for (let y = 0; y < h; y++) if (tmp[y * w + x]) { last = y; out[y * w + x] = 1; } else if (y - last <= r) out[y * w + x] = 1;
    let next = Infinity;
    for (let y = h - 1; y >= 0; y--) if (tmp[y * w + x]) next = y; else if (next - y <= r) out[y * w + x] = 1;
  }
  return out;
}

export function countMask(mask: Uint8Array) {
  let n = 0;
  for (let i = 0; i < mask.length; i++) n += mask[i] ? 1 : 0;
  return n;
}

// ---------- Fast marching (Telea) ----------

class Heap {
  private t: number[] = [];
  private i: number[] = [];
  get size() { return this.t.length; }
  push(t: number, i: number) {
    const a = this.t, b = this.i;
    let k = a.length;
    a.push(t); b.push(i);
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (a[p] <= t) break;
      a[k] = a[p]; b[k] = b[p]; k = p;
    }
    a[k] = t; b[k] = i;
  }
  pop(): number {
    const a = this.t, b = this.i;
    const top = b[0];
    const lt = a.pop()!, li = b.pop()!;
    const n = a.length;
    if (n) {
      let k = 0;
      for (;;) {
        let c = 2 * k + 1;
        if (c >= n) break;
        if (c + 1 < n && a[c + 1] < a[c]) c++;
        if (a[c] >= lt) break;
        a[k] = a[c]; b[k] = b[c]; k = c;
      }
      a[k] = lt; b[k] = li;
    }
    return top;
  }
}

/** The order in which marked pixels are filled, and which neighbours each one averages, with what weights. */
export type TeleaPlan = { order: Int32Array; start: Int32Array; nb: Int32Array; wt: Float32Array };

const KNOWN = 0, BAND = 1, INSIDE = 2;

export function planTelea(mask: Uint8Array, w: number, h: number, radius = 5): TeleaPlan {
  const n = w * h;
  const flag = new Uint8Array(n);
  const T = new Float32Array(n);
  const heap = new Heap();
  let holes = 0;
  for (let i = 0; i < n; i++) if (mask[i]) { flag[i] = INSIDE; T[i] = 1e6; holes++; }
  // The band: known pixels touching the marked area.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (flag[i] !== KNOWN) continue;
      if ((x > 0 && flag[i - 1] === INSIDE) || (x < w - 1 && flag[i + 1] === INSIDE) || (y > 0 && flag[i - w] === INSIDE) || (y < h - 1 && flag[i + w] === INSIDE)) {
        flag[i] = BAND;
        heap.push(0, i);
      }
    }
  }
  const order = new Int32Array(holes);
  const start = new Int32Array(holes + 1);
  let nb = new Int32Array(Math.max(16, holes * 24));
  let wt = new Float32Array(nb.length);
  let filled = 0, used = 0;

  const solve = (i1: number, i2: number) => {
    // i1, i2: two perpendicular neighbours (or -1 when off the picture).
    const k1 = i1 >= 0 && flag[i1] === KNOWN, k2 = i2 >= 0 && flag[i2] === KNOWN;
    if (k1 && k2) {
      const t1 = T[i1], t2 = T[i2];
      const r = Math.sqrt(Math.abs(2 - (t1 - t2) * (t1 - t2)));
      let s = (t1 + t2 - r) / 2;
      if (s >= t1 && s >= t2) return s;
      s += r;
      if (s >= t1 && s >= t2) return s;
      return 1e6;
    }
    if (k1) return 1 + T[i1];
    if (k2) return 1 + T[i2];
    return 1e6;
  };

  const r2 = radius * radius;
  while (heap.size) {
    const p = heap.pop();
    flag[p] = KNOWN;
    const px = p % w, py = (p - px) / w;
    const around = [px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1, py > 0 ? p - w : -1, py < h - 1 ? p + w : -1];
    for (const q of around) {
      if (q < 0 || flag[q] !== INSIDE) continue;
      const qx = q % w, qy = (q - qx) / w;
      const L = qx > 0 ? q - 1 : -1, R = qx < w - 1 ? q + 1 : -1, U = qy > 0 ? q - w : -1, D = qy < h - 1 ? q + w : -1;
      T[q] = Math.min(solve(U, L), solve(D, L), solve(U, R), solve(D, R));
      // Gradient of T at q, from neighbours that are not still inside.
      const tq = T[q];
      let gx = 0, gy = 0;
      if (R >= 0 && flag[R] !== INSIDE && L >= 0 && flag[L] !== INSIDE) gx = (T[R] - T[L]) / 2;
      else if (R >= 0 && flag[R] !== INSIDE) gx = T[R] - tq;
      else if (L >= 0 && flag[L] !== INSIDE) gx = tq - T[L];
      if (D >= 0 && flag[D] !== INSIDE && U >= 0 && flag[U] !== INSIDE) gy = (T[D] - T[U]) / 2;
      else if (D >= 0 && flag[D] !== INSIDE) gy = T[D] - tq;
      else if (U >= 0 && flag[U] !== INSIDE) gy = tq - T[U];
      const gl = Math.hypot(gx, gy) || 1;
      gx /= gl; gy /= gl;
      // Weights for every usable neighbour within the radius.
      if (used + (2 * radius + 1) ** 2 > nb.length) {
        const nn = new Int32Array(nb.length * 2); nn.set(nb); nb = nn;
        const nw = new Float32Array(wt.length * 2); nw.set(wt); wt = nw;
      }
      start[filled] = used;
      for (let dy = -radius; dy <= radius; dy++) {
        const y = qy + dy;
        if (y < 0 || y >= h) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const x = qx + dx;
          if (x < 0 || x >= w || (dx === 0 && dy === 0)) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 > r2) continue;
          const k = y * w + x;
          if (flag[k] === INSIDE) continue;
          const d = Math.sqrt(d2);
          const dir = Math.max(0.01, Math.abs((-dx * gx - dy * gy) / d));
          const dst = 1 / d2;
          const lev = 1 / (1 + Math.abs(T[k] - tq));
          nb[used] = k;
          wt[used] = dir * dst * lev;
          used++;
        }
      }
      order[filled++] = q;
      flag[q] = BAND;
      heap.push(tq, q);
    }
  }
  start[filled] = used;
  return { order: order.subarray(0, filled), start: start.subarray(0, filled + 1), nb: nb.subarray(0, used), wt: wt.subarray(0, used) };
}

/** Replays a plan on pixels with `stride` values per pixel, filling the first `channels` of each. */
export function applyTelea(plan: TeleaPlan, data: { [i: number]: number }, stride = 4, channels = 3, offset = 0) {
  const { order, start, nb, wt } = plan;
  const acc = new Float64Array(channels);
  for (let o = 0; o < order.length; o++) {
    acc.fill(0);
    let sum = 0;
    for (let j = start[o]; j < start[o + 1]; j++) {
      const k = nb[j] * stride + offset, a = wt[j];
      sum += a;
      for (let c = 0; c < channels; c++) acc[c] += a * data[k + c];
    }
    if (sum <= 0) continue;
    const p = order[o] * stride + offset;
    for (let c = 0; c < channels; c++) data[p + c] = acc[c] / sum;
  }
}

// ---------- Patch matching ----------

type Level = { w: number; h: number; c: Float32Array; m: Uint8Array };

function down(l: Level): Level {
  const w = Math.ceil(l.w / 2), h = Math.ceil(l.h / 2);
  const c = new Float32Array(w * h * 3), m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let dy = 0; dy < 2; dy++) {
        const sy = 2 * y + dy;
        if (sy >= l.h) continue;
        for (let dx = 0; dx < 2; dx++) {
          const sx = 2 * x + dx;
          if (sx >= l.w) continue;
          const i = sy * l.w + sx;
          if (l.m[i]) continue;
          r += l.c[i * 3]; g += l.c[i * 3 + 1]; b += l.c[i * 3 + 2]; n++;
        }
      }
      const o = y * w + x;
      if (n) { c[o * 3] = r / n; c[o * 3 + 1] = g / n; c[o * 3 + 2] = b / n; } else m[o] = 1;
    }
  }
  return { w, h, c, m };
}

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export type FillOptions = { patch?: number; seed?: number; onProgress?: (p: number) => void };

/** Fills the marked pixels of `img` in place by copying texture from the rest of it. */
export function patchFill(img: Rgba, mask: Uint8Array, opts: FillOptions = {}) {
  const { width: W, height: H, data } = img;
  const r = Math.max(1, Math.floor((opts.patch ?? 7) / 2));
  const P = 2 * r + 1;
  const rand = rng(opts.seed ?? 12345);
  if (!countMask(mask)) return;

  const base: Level = { w: W, h: H, c: new Float32Array(W * H * 3), m: mask };
  for (let i = 0; i < W * H; i++) {
    base.c[i * 3] = data[i * 4]; base.c[i * 3 + 1] = data[i * 4 + 1]; base.c[i * 3 + 2] = data[i * 4 + 2];
  }
  const levels = [base];
  for (;;) {
    const l = levels[levels.length - 1];
    if (Math.min(l.w, l.h) / 2 < 3 * P) break;
    const next = down(l);
    if (!countMask(next.m)) break;
    levels.push(next);
    const b = maskBounds(next.m, next.w, next.h)!;
    if (Math.max(b.x1 - b.x0, b.y1 - b.y0) <= P) break;
  }

  // The coarsest level starts from a smooth fill.
  const top = levels[levels.length - 1];
  applyTelea(planTelea(top.m, top.w, top.h, 3), top.c, 3, 3);

  let prevNnf: Int32Array | null = null;
  let prev: Level | null = null;
  const total = levels.length;
  for (let li = levels.length - 1; li >= 0; li--) {
    const L = levels[li];
    const { w, h, c, m } = L;
    const n = w * h;
    if (prev) {
      // Start this level from the coarser one's result.
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (!m[i]) continue;
          const j = Math.min(y >> 1, prev.h - 1) * prev.w + Math.min(x >> 1, prev.w - 1);
          c[i * 3] = prev.c[j * 3]; c[i * 3 + 1] = prev.c[j * 3 + 1]; c[i * 3 + 2] = prev.c[j * 3 + 2];
        }
      }
    }
    // Where a source patch may be taken from: inside the picture, with no marked pixel.
    const integral = new Int32Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) {
        row += m[y * w + x];
        integral[(y + 1) * (w + 1) + x + 1] = integral[y * (w + 1) + x + 1] + row;
      }
    }
    const valid = new Uint8Array(n);
    const sources: number[] = [];
    for (let y = r; y < h - r; y++) {
      for (let x = r; x < w - r; x++) {
        const a = integral[(y - r) * (w + 1) + (x - r)], b = integral[(y - r) * (w + 1) + x + r + 1];
        const cc = integral[(y + r + 1) * (w + 1) + (x - r)], d = integral[(y + r + 1) * (w + 1) + x + r + 1];
        if (d - b - cc + a === 0) { valid[y * w + x] = 1; sources.push(y * w + x); }
      }
    }
    if (!sources.length) {
      // Nothing to copy from: keep the smooth fill.
      if (li === levels.length - 1) { prev = L; continue; }
      applyTelea(planTelea(m, w, h, 3), c, 3, 3);
      prev = L; prevNnf = null; continue;
    }
    // Targets: every patch centre whose patch touches a marked pixel.
    const near = dilate(m, w, h, r);
    const targets: number[] = [];
    for (let i = 0; i < n; i++) if (near[i]) targets.push(i);
    const nnf = new Int32Array(n).fill(-1);
    const dist = new Float32Array(n).fill(Infinity);

    const distance = (p: number, q: number, best: number) => {
      const px = p % w, py = (p - px) / w, qx = q % w, qy = (q - qx) / w;
      let s = 0;
      for (let dy = -r; dy <= r; dy++) {
        const ty = Math.min(h - 1, Math.max(0, py + dy));
        const srow = (qy + dy) * w + qx;
        const trow = ty * w;
        for (let dx = -r; dx <= r; dx++) {
          const tx = Math.min(w - 1, Math.max(0, px + dx));
          const ti = (trow + tx) * 3, si = (srow + dx) * 3;
          const e0 = c[ti] - c[si], e1 = c[ti + 1] - c[si + 1], e2 = c[ti + 2] - c[si + 2];
          s += e0 * e0 + e1 * e1 + e2 * e2;
        }
        if (s >= best) return s;
      }
      return s;
    };
    const tryQ = (p: number, q: number) => {
      if (q < 0 || q >= n || !valid[q] || q === nnf[p]) return;
      const d = distance(p, q, dist[p]);
      if (d < dist[p]) { dist[p] = d; nnf[p] = q; }
    };
    const randomSource = () => sources[Math.floor(rand() * sources.length)];

    // Initial guesses: from the coarser level where possible, at random otherwise.
    for (const p of targets) {
      let q = -1;
      if (prevNnf && prev) {
        const px = p % w, py = (p - px) / w;
        const cp = Math.min(py >> 1, prev.h - 1) * prev.w + Math.min(px >> 1, prev.w - 1);
        const cq = prevNnf[cp];
        if (cq >= 0) {
          const cx = cq % prev.w, cy = (cq - cx) / prev.w;
          const qx = Math.min(w - 1 - r, Math.max(r, 2 * cx + (px & 1))), qy = Math.min(h - 1 - r, Math.max(r, 2 * cy + (py & 1)));
          q = qy * w + qx;
          if (!valid[q]) q = -1;
        }
      }
      if (q < 0) q = randomSource();
      nnf[p] = q;
      dist[p] = distance(p, q, Infinity);
    }

    const em = li === levels.length - 1 ? 6 : li === 0 ? 3 : 4;
    for (let it = 0; it < em; it++) {
      // Refresh distances against the current estimate.
      for (const p of targets) dist[p] = distance(p, nnf[p], Infinity);
      for (let pass = 0; pass < 3; pass++) {
        const fwd = pass % 2 === 0;
        for (let k = 0; k < targets.length; k++) {
          const p = targets[fwd ? k : targets.length - 1 - k];
          const px = p % w;
          // Propagation: a neighbour's good match, shifted by one.
          if (fwd) {
            if (px > 0 && nnf[p - 1] >= 0) tryQ(p, nnf[p - 1] + 1);
            if (p >= w && nnf[p - w] >= 0) tryQ(p, nnf[p - w] + w);
          } else {
            if (px < w - 1 && nnf[p + 1] >= 0) tryQ(p, nnf[p + 1] - 1);
            if (p + w < n && nnf[p + w] >= 0) tryQ(p, nnf[p + w] - w);
          }
          // Random search around the current match, in shrinking windows.
          const q0 = nnf[p];
          const qx = q0 % w, qy = (q0 - qx) / w;
          for (let R = Math.max(w, h); R >= 1; R >>= 1) {
            const x = Math.round(qx + (rand() * 2 - 1) * R), y = Math.round(qy + (rand() * 2 - 1) * R);
            if (x < r || y < r || x >= w - r || y >= h - r) continue;
            tryQ(p, y * w + x);
          }
        }
      }
      // Vote: each marked pixel becomes the weighted average of what the patches over it propose.
      const sample: number[] = [];
      for (let k = 0; k < targets.length; k += Math.max(1, Math.floor(targets.length / 200))) sample.push(dist[targets[k]]);
      sample.sort((a, b) => a - b);
      const sigma2 = Math.max(1, sample[Math.floor(sample.length * 0.75)] || 1);
      const acc = new Float32Array(n * 3), wsum = new Float32Array(n);
      for (const p of targets) {
        const q = nnf[p];
        const a = Math.exp(-dist[p] / (2 * sigma2)) + 1e-6;
        const px = p % w, py = (p - px) / w, qx = q % w, qy = (q - qx) / w;
        for (let dy = -r; dy <= r; dy++) {
          const ty = py + dy;
          if (ty < 0 || ty >= h) continue;
          for (let dx = -r; dx <= r; dx++) {
            const tx = px + dx;
            if (tx < 0 || tx >= w) continue;
            const t = ty * w + tx;
            if (!m[t]) continue;
            const s = ((qy + dy) * w + qx + dx) * 3;
            acc[t * 3] += a * c[s]; acc[t * 3 + 1] += a * c[s + 1]; acc[t * 3 + 2] += a * c[s + 2];
            wsum[t] += a;
          }
        }
      }
      for (let t = 0; t < n; t++) {
        if (!m[t] || !wsum[t]) continue;
        c[t * 3] = acc[t * 3] / wsum[t]; c[t * 3 + 1] = acc[t * 3 + 1] / wsum[t]; c[t * 3 + 2] = acc[t * 3 + 2] / wsum[t];
      }
    }
    opts.onProgress?.((total - li) / total);
    prev = L;
    prevNnf = nnf;
  }

  for (let i = 0; i < W * H; i++) {
    if (!mask[i]) continue;
    data[i * 4] = base.c[i * 3]; data[i * 4 + 1] = base.c[i * 3 + 1]; data[i * 4 + 2] = base.c[i * 3 + 2];
  }
}

// ---------- The whole job, on a part of a picture ----------

/** Copies a rectangle out of a picture. */
export function cropRgba(img: Rgba, b: Bounds): Rgba {
  const w = b.x1 - b.x0, h = b.y1 - b.y0;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) data.set(img.data.subarray(((b.y0 + y) * img.width + b.x0) * 4, ((b.y0 + y) * img.width + b.x1) * 4), y * w * 4);
  return { data, width: w, height: h };
}

export function cropMask(mask: Uint8Array, W: number, b: Bounds) {
  const w = b.x1 - b.x0, h = b.y1 - b.y0;
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) out.set(mask.subarray((b.y0 + y) * W + b.x0, (b.y0 + y) * W + b.x1), y * w);
  return out;
}

/** The area worth working on: the marks plus enough surroundings to copy texture from. */
export function workArea(b: Bounds, W: number, H: number): Bounds {
  const margin = Math.round(Math.min(400, Math.max(48, Math.max(b.x1 - b.x0, b.y1 - b.y0))));
  return { x0: Math.max(0, b.x0 - margin), y0: Math.max(0, b.y0 - margin), x1: Math.min(W, b.x1 + margin), y1: Math.min(H, b.y1 + margin) };
}

const MAX_WORK = 1_200_000; // pixels in the area worked on; bigger areas are worked on at a smaller size

function shrink(img: Rgba, mask: Uint8Array, f: number): { img: Rgba; mask: Uint8Array } {
  const w = Math.ceil(img.width / f), h = Math.ceil(img.height / f);
  const data = new Uint8ClampedArray(w * h * 4), m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, n = 0, holes = 0;
      for (let sy = y * f; sy < Math.min(img.height, (y + 1) * f); sy++) {
        for (let sx = x * f; sx < Math.min(img.width, (x + 1) * f); sx++) {
          const i = sy * img.width + sx;
          if (mask[i]) { holes++; continue; }
          r += img.data[i * 4]; g += img.data[i * 4 + 1]; b += img.data[i * 4 + 2]; n++;
        }
      }
      const o = y * w + x;
      if (holes || !n) m[o] = 1;
      if (n) { data[o * 4] = r / n; data[o * 4 + 1] = g / n; data[o * 4 + 2] = b / n; }
      data[o * 4 + 3] = 255;
    }
  }
  return { img: { data, width: w, height: h }, mask: m };
}

/**
 * Fills the marked pixels of a picture in place. `mask` has one byte per pixel, non-zero where to fill.
 * Returns the rectangle that changed, or null if nothing was marked.
 */
export function fillMarked(img: Rgba, mask: Uint8Array, opts: FillOptions & { method?: "patch" | "smooth" } = {}): Bounds | null {
  const b = maskBounds(mask, img.width, img.height);
  if (!b) return null;
  const area = workArea(b, img.width, img.height);
  const part = cropRgba(img, area);
  const pm = cropMask(mask, img.width, area);
  const f = Math.max(1, Math.ceil(Math.sqrt((part.width * part.height) / MAX_WORK)));
  if (opts.method === "smooth") {
    applyTelea(planTelea(pm, part.width, part.height, 5), part.data, 4, 3);
  } else if (f === 1) {
    patchFill(part, pm, opts);
  } else {
    // Work on a smaller copy, then bring the result back up, only into the marked pixels.
    const small = shrink(part, pm, f);
    patchFill(small.img, small.mask, opts);
    const sw = small.img.width, sh = small.img.height;
    for (let y = 0; y < part.height; y++) {
      for (let x = 0; x < part.width; x++) {
        const i = y * part.width + x;
        if (!pm[i]) continue;
        const fx = Math.min(sw - 1, Math.max(0, (x + 0.5) / f - 0.5)), fy = Math.min(sh - 1, Math.max(0, (y + 0.5) / f - 0.5));
        const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1);
        const ax = fx - x0, ay = fy - y0;
        for (let ch = 0; ch < 3; ch++) {
          const v = (1 - ay) * ((1 - ax) * small.img.data[(y0 * sw + x0) * 4 + ch] + ax * small.img.data[(y0 * sw + x1) * 4 + ch])
            + ay * ((1 - ax) * small.img.data[(y1 * sw + x0) * 4 + ch] + ax * small.img.data[(y1 * sw + x1) * 4 + ch]);
          part.data[i * 4 + ch] = v;
        }
      }
    }
  }
  // Transparency, where the picture has some, is filled smoothly from around the mark too.
  let seeThrough = false;
  for (let i = 3; i < part.data.length; i += 4) if (part.data[i] < 255) { seeThrough = true; break; }
  if (seeThrough) applyTelea(planTelea(pm, part.width, part.height, 3), part.data, 4, 1, 3);
  for (let y = 0; y < part.height; y++) {
    for (let x = 0; x < part.width; x++) {
      const i = y * part.width + x;
      if (!pm[i]) continue;
      const o = ((area.y0 + y) * img.width + area.x0 + x) * 4;
      img.data[o] = part.data[i * 4]; img.data[o + 1] = part.data[i * 4 + 1]; img.data[o + 2] = part.data[i * 4 + 2];
      img.data[o + 3] = part.data[i * 4 + 3];
    }
  }
  return b;
}
