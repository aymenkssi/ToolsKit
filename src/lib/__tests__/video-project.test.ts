import { describe, expect, it } from "vitest";
import {
  captionsAt, clampCaptions, clipAt, clipLength, emptyProject, fadeLevel, fitRect, frameSize, layout, moveClip, musicLevel, reorderClip, splitAt, totalDuration,
  type Clip, type Project,
} from "../video-project";

const clip = (id: string, from: number, to: number, extra: Partial<Clip> = {}): Clip => ({
  id, source: "s", kind: "video", from, to, volume: 1, fit: "contain", fadeIn: false, fadeOut: false, ...extra,
});
const project = (...clips: Clip[]): Project => ({ ...emptyProject(), clips });

describe("video project", () => {
  it("lays clips end to end", () => {
    const p = project(clip("a", 2, 5), clip("b", 0, 4));
    expect(totalDuration(p)).toBe(7);
    expect(layout(p).map((s) => [s.start, s.end])).toEqual([[0, 3], [3, 7]]);
  });

  it("finds the clip and source time under the playhead", () => {
    const p = project(clip("a", 2, 5), clip("b", 10, 14));
    expect(clipAt(p, 1)).toMatchObject({ index: 0, sourceTime: 3 });
    expect(clipAt(p, 3)).toMatchObject({ index: 1, sourceTime: 10 });
    expect(clipAt(p, 7)).toMatchObject({ index: 1, sourceTime: 14 });
    expect(clipAt(p, 7.5)).toBeNull();
  });

  it("splits a clip in two and keeps fades on the outer edges", () => {
    const p = project(clip("a", 0, 6, { fadeIn: true, fadeOut: true }));
    const q = splitAt(p, 2, "b");
    expect(q.clips.map((c) => [c.id, c.from, c.to, c.fadeIn, c.fadeOut])).toEqual([["a", 0, 2, true, false], ["b", 2, 6, false, true]]);
    expect(totalDuration(q)).toBe(6);
    expect(splitAt(p, 0.05, "c")).toBe(p);
  });

  it("moves clips and ignores moves past the ends", () => {
    const p = project(clip("a", 0, 1), clip("b", 0, 2));
    expect(moveClip(p, "b", -1).clips.map((c) => c.id)).toEqual(["b", "a"]);
    expect(moveClip(p, "a", -1)).toBe(p);
  });

  it("speeds clips up and slows them down", () => {
    const p = project(clip("a", 2, 6, { speed: 2 }), clip("b", 0, 3, { speed: 0.5 }));
    expect(layout(p).map((s) => [s.start, s.end])).toEqual([[0, 2], [2, 8]]);
    expect(totalDuration(p)).toBe(8);
    expect(clipAt(p, 1)).toMatchObject({ index: 0, sourceTime: 4 });
    expect(clipAt(p, 4)).toMatchObject({ index: 1, sourceTime: 1 });
    // A cut keeps the speed on both parts and lands on the same picture.
    const q = splitAt(p, 1, "c");
    expect(q.clips.slice(0, 2).map((c) => [c.from, c.to, c.speed])).toEqual([[2, 4, 2], [4, 6, 2]]);
    expect(totalDuration(q)).toBe(8);
    // Photos ignore speed; out-of-range speeds are held to 0.25–4.
    expect(clipLength({ ...clip("i", 0, 3), kind: "image", speed: 3 })).toBe(3);
    expect(clipLength(clip("x", 0, 8, { speed: 100 }))).toBe(2);
  });

  it("puts a dragged clip at any place in the sequence", () => {
    const p = project(clip("a", 0, 1), clip("b", 0, 2), clip("c", 0, 3), clip("d", 0, 1));
    const ids = (q: Project) => q.clips.map((c) => c.id).join("");
    expect(ids(reorderClip(p, "a", 3))).toBe("bcda");
    expect(ids(reorderClip(p, "d", 0))).toBe("dabc");
    expect(ids(reorderClip(p, "b", 2))).toBe("acbd");
    expect(reorderClip(p, "c", 2)).toBe(p);
    expect(ids(reorderClip(p, "a", 99))).toBe("bcda");
    expect(reorderClip(p, "zz", 0)).toBe(p);
  });

  it("fades the picture and the music", () => {
    const c = clip("a", 0, 4, { fadeIn: true, fadeOut: true });
    expect(fadeLevel(c, 0)).toBe(0);
    expect(fadeLevel(c, 0.25)).toBeCloseTo(0.5);
    expect(fadeLevel(c, 2)).toBe(1);
    expect(fadeLevel(c, 4)).toBe(0);
    const m = { source: "m", from: 0, volume: 0.8, fadeOut: true };
    expect(musicLevel(m, 0, 10)).toBeCloseTo(0.8);
    expect(musicLevel(m, 9, 10)).toBeCloseTo(0.4);
    expect(musicLevel({ ...m, fadeOut: false }, 10, 10)).toBeCloseTo(0.8);
  });

  it("sizes frames with even sides and fits pictures", () => {
    expect(frameSize("16:9", 720)).toEqual({ width: 1280, height: 720 });
    expect(frameSize("9:16", 1080)).toEqual({ width: 1080, height: 1920 });
    expect(frameSize("4:5", 720)).toEqual({ width: 720, height: 900 });
    const frame = { width: 720, height: 1280 };
    expect(fitRect({ width: 1920, height: 1080 }, frame, "contain")).toMatchObject({ width: 720, x: 0 });
    expect(fitRect({ width: 1920, height: 1080 }, frame, "cover")).toMatchObject({ height: 1280, y: 0 });
  });

  it("keeps captions inside the video", () => {
    const base = project(clip("a", 0, 5));
    const cap = { id: "t", text: "Hi", start: 3, end: 8, place: "bottom" as const, size: 0.07, color: "#ffffff", box: true, bold: true };
    const p = clampCaptions({ ...base, captions: [cap, { ...cap, id: "u", start: 6, end: 7 }] });
    expect(p.captions).toEqual([{ ...cap, end: 5 }]);
    expect(captionsAt(p, 4).map((c) => c.id)).toEqual(["t"]);
    expect(captionsAt(p, 5)).toEqual([]);
  });
});
