// The video editor's project: clips laid end to end, text on top, one music track.
// Plain data and arithmetic only, so it can be tested without a browser.

export type Aspect = "16:9" | "9:16" | "1:1" | "4:5";
export type Fit = "contain" | "cover";
export type TextPlace = "top" | "middle" | "bottom";

/** A piece of a source file on the main track. Times `from` and `to` are in the source, in seconds. */
export type Clip = {
  id: string;
  source: string; // key of the file in the editor's media list
  kind: "video" | "image";
  from: number;
  to: number;
  volume: number; // 0 to 2, 1 is as recorded
  fit: Fit;
  fadeIn: boolean;
  fadeOut: boolean;
  /** How fast the clip plays: 2 is twice as fast (half as long), 0.5 is slow motion. Missing means 1. */
  speed?: number;
};

/** Words over the picture between two moments of the finished video. */
export type Caption = {
  id: string;
  text: string;
  start: number;
  end: number;
  place: TextPlace;
  size: number; // share of the picture's height, 0.03 to 0.15
  color: string; // the user's own colour: data, not an interface colour
  box: boolean; // dark band behind the words for legibility
  bold: boolean;
};

/** One song or voice-over under the whole video, starting at its `from` second. */
export type Music = { source: string; from: number; volume: number; fadeOut: boolean };

export type Project = {
  aspect: Aspect;
  background: string; // colour around a picture that doesn't fill the frame
  clips: Clip[];
  captions: Caption[];
  music: Music | null;
};

export const FADE = 0.5; // seconds, for a clip's fade from or to black
export const MUSIC_FADE = 2; // seconds, for the music's fade at the end
export const MIN_CLIP = 0.1;
export const MAX_DURATION = 15 * 60;
export const IMAGE_SECONDS = 3;

export const emptyProject = (): Project => ({ aspect: "16:9", background: "#000000", clips: [], captions: [], music: null });

export const MIN_SPEED = 0.25;
export const MAX_SPEED = 4;
export const SPEEDS = [0.5, 1, 1.5, 2, 3, 4];

/** A clip's speed, kept in range; photos always show at their set length. */
export const clipSpeed = (c: Clip) => (c.kind === "image" ? 1 : Math.max(MIN_SPEED, Math.min(MAX_SPEED, c.speed ?? 1)));

/** How long the clip lasts in the finished video, after its speed. */
export const clipLength = (c: Clip) => Math.max(0, c.to - c.from) / clipSpeed(c);

export function totalDuration(p: Pick<Project, "clips">) {
  return p.clips.reduce((sum, c) => sum + clipLength(c), 0);
}

/** Where each clip starts and ends in the finished video. */
export function layout(p: Pick<Project, "clips">) {
  let t = 0;
  return p.clips.map((clip) => {
    const start = t;
    t += clipLength(clip);
    return { clip, start, end: t };
  });
}

/** The clip playing at moment `t` of the finished video, and the matching moment in its source. */
export function clipAt(p: Pick<Project, "clips">, t: number) {
  const spans = layout(p);
  for (let i = 0; i < spans.length; i++) {
    const s = spans[i];
    // The last clip owns its final instant too, so the end of the video still shows a picture.
    if (t >= s.start && (t < s.end || (i === spans.length - 1 && t <= s.end))) {
      return { ...s, index: i, local: t - s.start, sourceTime: Math.min(s.clip.to, s.clip.from + (t - s.start) * clipSpeed(s.clip)) };
    }
  }
  return null;
}

/** Cuts the clip under moment `t` in two; does nothing if either part would be too short. */
export function splitAt(p: Project, t: number, newId: string): Project {
  const hit = clipAt(p, t);
  if (!hit || hit.local < MIN_CLIP || clipLength(hit.clip) - hit.local < MIN_CLIP) return p;
  const cut = hit.sourceTime;
  const left: Clip = { ...hit.clip, to: cut, fadeOut: false };
  const right: Clip = { ...hit.clip, id: newId, from: cut, fadeIn: false };
  const clips = [...p.clips];
  clips.splice(hit.index, 1, left, right);
  return { ...p, clips };
}

export function moveClip(p: Project, id: string, by: -1 | 1): Project {
  const i = p.clips.findIndex((c) => c.id === id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= p.clips.length) return p;
  const clips = [...p.clips];
  [clips[i], clips[j]] = [clips[j], clips[i]];
  return { ...p, clips };
}

/** Takes a clip out and puts it back at position `to` (0 is first), counted among the clips that stay. */
export function reorderClip(p: Project, id: string, to: number): Project {
  const i = p.clips.findIndex((c) => c.id === id);
  if (i < 0) return p;
  const rest = p.clips.filter((c) => c.id !== id);
  const at = Math.max(0, Math.min(rest.length, Math.round(to)));
  if (at === i) return p;
  return { ...p, clips: [...rest.slice(0, at), p.clips[i], ...rest.slice(at)] };
}

/** How bright the picture is at `local` seconds into a clip: 0 is black, 1 is full. */
export function fadeLevel(clip: Clip, local: number) {
  const len = clipLength(clip);
  const f = Math.min(FADE, len / 2);
  let level = 1;
  if (clip.fadeIn && f > 0) level = Math.min(level, local / f);
  if (clip.fadeOut && f > 0) level = Math.min(level, (len - local) / f);
  return Math.max(0, Math.min(1, level));
}

/** The music's loudness at moment `t`, with its fade at the end of the video. */
export function musicLevel(m: Music, t: number, total: number) {
  if (!m.fadeOut) return m.volume;
  const f = Math.min(MUSIC_FADE, total / 2);
  return f > 0 ? m.volume * Math.max(0, Math.min(1, (total - t) / f)) : m.volume;
}

export const captionsAt = (p: Pick<Project, "captions">, t: number) => p.captions.filter((c) => t >= c.start && t < c.end);

/** Output size in pixels for a frame shape and a height class (720 or 1080), always even. */
export function frameSize(aspect: Aspect, quality: 720 | 1080) {
  const short = quality;
  const [w, h] = aspect.split(":").map(Number);
  const even = (n: number) => Math.round(n / 2) * 2;
  if (w >= h) return { width: even((short * w) / h), height: short };
  return { width: short, height: even((short * h) / w) };
}

/** Where a picture of size `src` goes inside a frame, either whole (contain) or filling it (cover). */
export function fitRect(src: { width: number; height: number }, frame: { width: number; height: number }, fit: Fit) {
  if (!src.width || !src.height) return { x: 0, y: 0, width: frame.width, height: frame.height };
  const scale = fit === "contain" ? Math.min(frame.width / src.width, frame.height / src.height) : Math.max(frame.width / src.width, frame.height / src.height);
  const width = src.width * scale;
  const height = src.height * scale;
  return { x: (frame.width - width) / 2, y: (frame.height - height) / 2, width, height };
}

/** Keeps captions inside the video once clips are cut or removed. */
export function clampCaptions(p: Project): Project {
  const total = totalDuration(p);
  const captions = p.captions
    .map((c) => ({ ...c, start: Math.min(c.start, total), end: Math.min(c.end, total) }))
    .filter((c) => c.end - c.start >= MIN_CLIP);
  return captions.length === p.captions.length && captions.every((c, i) => c.start === p.captions[i].start && c.end === p.captions[i].end) ? p : { ...p, captions };
}
