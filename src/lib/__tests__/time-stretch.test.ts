import { describe, expect, it } from "vitest";
import { stretch } from "../time-stretch";

const RATE = 16000;
const sine = (hz: number, seconds: number) => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => Math.sin((2 * Math.PI * hz * i) / RATE));
/** Frequency from upward zero crossings, away from the edges. */
function pitch(x: Float32Array) {
  const a = Math.floor(x.length * 0.1);
  const b = Math.floor(x.length * 0.9);
  let n = 0;
  for (let i = a + 1; i < b; i++) if (x[i - 1] < 0 && x[i] >= 0) n++;
  return n / ((b - a) / RATE);
}
const rms = (x: Float32Array) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);

describe("time stretch", () => {
  it.each([2, 1.5, 4, 0.5])("plays %s× as fast at the same pitch and loudness", (speed) => {
    const input = sine(440, 2);
    const [out] = stretch([input], speed, RATE);
    expect(out.length).toBe(Math.ceil(input.length / speed));
    expect(pitch(out)).toBeGreaterThan(430);
    expect(pitch(out)).toBeLessThan(450);
    const mid = out.subarray(Math.floor(out.length * 0.1), Math.floor(out.length * 0.9));
    expect(rms(mid)).toBeGreaterThan(0.6);
    expect(rms(mid)).toBeLessThan(0.8);
  });

  it("keeps channels in step and leaves speed 1 untouched", () => {
    const left = sine(300, 1);
    const right = sine(300, 1).map((v) => v * 0.5);
    const [l, r] = stretch([left, right], 2, RATE);
    expect(l.length).toBe(r.length);
    for (let i = 0; i < l.length; i += 97) expect(r[i]).toBeCloseTo(l[i] * 0.5, 5);
    const [same] = stretch([left], 1, RATE);
    expect(same).toEqual(left);
    expect(same).not.toBe(left);
  });
});
