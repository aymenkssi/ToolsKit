// Changes how long a sound lasts without changing its pitch, so a sped-up clip keeps natural voices.
// WSOLA: short overlapping windows of the input are copied at a new spacing; each one is nudged
// (within a few milliseconds) to where it lines up best with the previous one, which avoids echoes and clicks.
// Plain arithmetic, so it runs and is tested without a browser.

/**
 * Plays `channels` (all the same length, at `rate` samples per second) `speed` times as fast.
 * Returns new channels of length ceil(length / speed); speed 1 returns copies of the input.
 */
export function stretch(channels: Float32Array[], speed: number, rate: number): Float32Array<ArrayBuffer>[] {
  const inLen = channels[0]?.length ?? 0;
  const outLen = Math.max(1, Math.ceil(inLen / speed));
  if (!inLen || Math.abs(speed - 1) < 1e-3) return channels.map((c) => c.slice());

  const N = 2 * Math.max(32, Math.round((0.04 * rate) / 2)); // window, about 40 ms
  const hop = N / 2; // output spacing: windows overlap by half
  const tol = Math.max(8, Math.round(0.008 * rate)); // how far a window may be nudged
  const window = new Float32Array(N);
  for (let n = 0; n < N; n++) window[n] = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / N); // halves add up to 1

  // One mono guide to pick the nudges, applied to every channel alike.
  const guide = new Float32Array(inLen);
  for (const c of channels) for (let i = 0; i < inLen; i++) guide[i] += c[i] / channels.length;

  const out = channels.map(() => new Float32Array(outLen));
  const STRIDE = 4; // compare every 4th sample: plenty to find the best fit
  let prev = 0;
  for (let k = 0; ; k++) {
    const at = k * hop;
    if (at >= outLen) break;
    const nominal = Math.round(k * hop * speed);
    let pos = nominal;
    if (k > 0) {
      // Where the previous window would naturally carry on, and the nudge that matches it best.
      const natural = prev + hop;
      let best = -Infinity;
      for (let d = -tol; d <= tol; d += 2) {
        const p = nominal + d;
        if (p < 0 || p + N > inLen) continue;
        let sum = 0;
        for (let n = 0; n < N && natural + n < inLen; n += STRIDE) sum += guide[p + n] * guide[natural + n];
        if (sum > best) { best = sum; pos = p; }
      }
    }
    pos = Math.max(0, Math.min(inLen - 1, pos));
    for (let ch = 0; ch < channels.length; ch++) {
      const src = channels[ch];
      const dst = out[ch];
      for (let n = 0; n < N; n++) {
        const o = at + n;
        if (o >= outLen) break;
        const i = pos + n;
        if (i >= inLen) break;
        // The very first half-window has nothing before it to add up with, so it is taken whole.
        const w = k === 0 && n < hop ? 1 : window[n];
        dst[o] += src[i] * w;
      }
    }
    prev = pos;
  }
  return out;
}
