"use client";

// Draws the video editor's frames, for the live preview and for the export, with the
// same code so the file looks like the preview. Export encodes with mediabunny.
import {
  ALL_FORMATS, AudioBufferSink, AudioBufferSource, BlobSource, BufferTarget, CanvasSink, CanvasSource, Input, Mp4OutputFormat, Output,
  QUALITY_HIGH, type InputAudioTrack, type InputVideoTrack,
} from "mediabunny";
import { msg } from "@/lib/i18n";
import { mp4Codecs, type MediaError } from "@/lib/media";
import { stretch } from "@/lib/time-stretch";
import {
  captionsAt, clipAt, clipLength, clipSpeed, fadeLevel, fitRect, frameSize, layout, musicLevel, totalDuration,
  type Caption, type Project,
} from "@/lib/video-project";

export const FPS = 30;
const RATE = 48000;

export type Picture = { image: CanvasImageSource; width: number; height: number } | null;

/** A file the project uses, as the editor loaded it. */
export type Source = { file: File; kind: "video" | "image" | "audio"; width: number; height: number; duration: number; hasAudio: boolean; bitmap?: ImageBitmap };

const fail = (code: MediaError["code"], message: string): MediaError => ({ code, message });

function wrap(g: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(""); continue; }
    let line = words[0];
    for (const w of words.slice(1)) {
      if (g.measureText(line + " " + w).width <= maxWidth) line += " " + w;
      else { out.push(line); line = w; }
    }
    out.push(line);
  }
  return out;
}

function drawCaption(g: CanvasRenderingContext2D, c: Caption, width: number, height: number) {
  if (!c.text.trim()) return;
  const px = Math.max(8, Math.round(c.size * height));
  g.font = `${c.bold ? 700 : 500} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const lines = wrap(g, c.text, width * 0.88);
  const lineH = px * 1.25;
  const blockH = lines.length * lineH;
  const margin = height * 0.07;
  const top = c.place === "top" ? margin : c.place === "middle" ? (height - blockH) / 2 : height - margin - blockH;
  lines.forEach((line, i) => {
    const y = top + i * lineH + lineH / 2;
    if (c.box) {
      const w = g.measureText(line).width + px * 0.8;
      g.fillStyle = "rgba(0, 0, 0, 0.62)";
      g.beginPath();
      g.roundRect(width / 2 - w / 2, y - lineH / 2, w, lineH, px * 0.2);
      g.fill();
      g.shadowColor = "transparent";
    } else {
      g.shadowColor = "rgba(0, 0, 0, 0.75)";
      g.shadowBlur = px * 0.25;
      g.shadowOffsetY = px * 0.05;
    }
    g.fillStyle = c.color;
    g.fillText(line, width / 2, y);
    g.shadowColor = "transparent";
    g.shadowBlur = 0;
    g.shadowOffsetY = 0;
  });
}

/** One frame of the finished video at moment `t`, given the picture of the clip playing then. */
export function drawFrame(g: CanvasRenderingContext2D, project: Project, t: number, picture: Picture) {
  const { width, height } = g.canvas;
  g.save();
  g.globalAlpha = 1;
  g.fillStyle = project.background;
  g.fillRect(0, 0, width, height);
  const hit = clipAt(project, t);
  if (hit && picture) {
    const r = fitRect(picture, { width, height }, hit.clip.fit);
    g.save();
    g.beginPath();
    g.rect(0, 0, width, height);
    g.clip();
    g.drawImage(picture.image, r.x, r.y, r.width, r.height);
    g.restore();
    const level = fadeLevel(hit.clip, hit.local);
    if (level < 1) {
      g.fillStyle = `rgba(0, 0, 0, ${1 - level})`;
      g.fillRect(0, 0, width, height);
    }
  }
  for (const c of captionsAt(project, t)) drawCaption(g, c, width, height);
  g.restore();
}

/** Copies the decoded sound of `track` between two moments into one buffer. */
async function readAudio(track: InputAudioTrack, from: number, to: number) {
  const sink = new AudioBufferSink(track);
  const rate = track.sampleRate;
  const channels = Math.min(2, Math.max(1, track.numberOfChannels));
  const length = Math.max(1, Math.ceil((to - from) * rate));
  const out = new AudioBuffer({ numberOfChannels: channels, length, sampleRate: rate });
  for await (const { buffer, timestamp } of sink.buffers(from, to)) {
    const skip = Math.max(0, Math.round((from - timestamp) * buffer.sampleRate));
    const at = Math.max(0, Math.round((timestamp - from) * rate));
    for (let ch = 0; ch < channels; ch++) {
      const src = buffer.getChannelData(Math.min(ch, buffer.numberOfChannels - 1));
      const room = length - at;
      if (room <= 0) break;
      out.copyToChannel(src.subarray(skip, skip + room), ch, at);
    }
  }
  return out;
}

/** The same sound played `speed` times as fast, at its own pitch. */
function withSpeed(buffer: AudioBuffer, speed: number) {
  if (speed === 1) return buffer;
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, ch) => buffer.getChannelData(ch));
  const out = stretch(channels, speed, buffer.sampleRate);
  const result = new AudioBuffer({ numberOfChannels: out.length, length: out[0].length, sampleRate: buffer.sampleRate });
  out.forEach((data, ch) => result.copyToChannel(data, ch));
  return result;
}

/** Mixes the clips' own sound and the music into one track as long as the video. */
async function mixAudio(project: Project, sources: Record<string, Source>, open: (key: string) => Input, isStopped: () => boolean) {
  const total = totalDuration(project);
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(total * RATE)), RATE);
  let any = false;
  for (const { clip, start, end } of layout(project)) {
    const src = sources[clip.source];
    if (clip.kind !== "video" || !src?.hasAudio || clip.volume <= 0) continue;
    if (isStopped()) throw fail("cancelled", "Stopped.");
    const track = await open(clip.source).getPrimaryAudioTrack();
    if (!track) continue;
    const node = ctx.createBufferSource();
    node.buffer = withSpeed(await readAudio(track, clip.from, clip.to), clipSpeed(clip));
    const gain = ctx.createGain();
    const f = Math.min(0.5, clipLength(clip) / 2);
    gain.gain.setValueAtTime(clip.fadeIn ? 0 : clip.volume, start);
    if (clip.fadeIn) gain.gain.linearRampToValueAtTime(clip.volume, start + f);
    if (clip.fadeOut) {
      gain.gain.setValueAtTime(clip.volume, end - f);
      gain.gain.linearRampToValueAtTime(0, end);
    }
    node.connect(gain).connect(ctx.destination);
    node.start(start, 0, end - start);
    any = true;
  }
  const m = project.music;
  if (m && sources[m.source] && m.volume > 0) {
    const track = await open(m.source).getPrimaryAudioTrack();
    if (track) {
      const length = Math.min(total, Math.max(0, sources[m.source].duration - m.from));
      if (length > 0) {
        const node = ctx.createBufferSource();
        node.buffer = await readAudio(track, m.from, m.from + length);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(m.volume, 0);
        if (m.fadeOut) {
          const f = Math.min(2, total / 2);
          gain.gain.setValueAtTime(m.volume, Math.max(0, total - f));
          gain.gain.linearRampToValueAtTime(musicLevel(m, total, total), total);
        }
        node.connect(gain).connect(ctx.destination);
        node.start(0, 0, length);
        any = true;
      }
    }
  }
  return any ? ctx.startRendering() : null;
}

type Hooks = { onProgress?: (p: number) => void; onStart?: (stop: () => void) => void };

/** Renders the whole project to an MP4 file. */
export async function exportProject(project: Project, sources: Record<string, Source>, quality: 720 | 1080, hooks: Hooks = {}) {
  const total = totalDuration(project);
  if (total <= 0) throw fail("unsupported", msg("Add at least one clip to the timeline first."));
  const { width, height } = frameSize(project.aspect, quality);
  const codecs = await mp4Codecs(width, height);
  if (!codecs.video) throw fail("unsupported", msg("Your browser can't encode video. Try a recent Chrome, Edge, Safari or Firefox."));

  let stopped = false;
  const isStopped = () => stopped;
  const inputs = new Map<string, Input>();
  const open = (key: string) => {
    if (!inputs.has(key)) inputs.set(key, new Input({ source: new BlobSource(sources[key].file), formats: ALL_FORMATS }));
    return inputs.get(key)!;
  };

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d")!;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const video = new CanvasSource(canvas, { codec: codecs.video, bitrate: QUALITY_HIGH });
  output.addVideoTrack(video, { frameRate: FPS });
  const wantsAudio = !!codecs.audio && (project.clips.some((c) => c.kind === "video" && c.volume > 0 && sources[c.source]?.hasAudio) || !!project.music);
  const audio = wantsAudio ? new AudioBufferSource({ codec: codecs.audio!, bitrate: 160e3 }) : null;
  if (audio) output.addAudioTrack(audio);
  hooks.onStart?.(() => { stopped = true; });

  try {
    await output.start();
    const frames = Math.max(1, Math.round(total * FPS));
    let done = 0;
    for (const { clip, start, end } of layout(project)) {
      // The frames whose moment falls in this clip.
      const first = Math.ceil(start * FPS - 1e-6);
      const last = Math.min(frames, Math.ceil(end * FPS - 1e-6));
      const times: number[] = [];
      for (let i = first; i < last; i++) times.push(i / FPS);
      if (!times.length) continue;
      const src = sources[clip.source];
      const emit = async (picture: Picture, t: number) => {
        if (stopped) throw fail("cancelled", "Stopped.");
        drawFrame(g, project, t, picture);
        await video.add(t, 1 / FPS);
        hooks.onProgress?.((++done / frames) * (audio ? 0.85 : 0.98));
      };
      if (clip.kind === "image") {
        const picture = src.bitmap ? { image: src.bitmap, width: src.bitmap.width, height: src.bitmap.height } : null;
        for (const t of times) await emit(picture, t);
        continue;
      }
      const track: InputVideoTrack | null = await open(clip.source).getPrimaryVideoTrack();
      if (!track) {
        for (const t of times) await emit(null, t);
        continue;
      }
      // Big sources are decoded no larger than the frame needs.
      const scale = Math.min(1, Math.max(width / track.displayWidth, height / track.displayHeight) * 1.0001);
      const sink = new CanvasSink(track, { width: Math.max(2, Math.round(track.displayWidth * scale)), height: Math.max(2, Math.round(track.displayHeight * scale)), fit: "fill", poolSize: 2 });
      const firstTs = await track.getFirstTimestamp();
      const speed = clipSpeed(clip);
      const sourceTimes = times.map((t) => Math.max(firstTs, Math.min(clip.to, clip.from + (t - start) * speed)));
      let i = 0;
      let lastPicture: Picture = null;
      for await (const wrapped of sink.canvasesAtTimestamps(sourceTimes)) {
        if (wrapped) lastPicture = { image: wrapped.canvas as HTMLCanvasElement, width: wrapped.canvas.width, height: wrapped.canvas.height };
        await emit(lastPicture, times[i++]);
      }
      while (i < times.length) await emit(lastPicture, times[i++]);
    }
    if (audio) {
      const mixed = await mixAudio(project, sources, open, isStopped);
      if (stopped) throw fail("cancelled", "Stopped.");
      if (mixed) await audio.add(mixed);
      hooks.onProgress?.(0.98);
    }
    await output.finalize();
    const buffer = (output.target as BufferTarget).buffer;
    if (!buffer) throw fail("unknown", msg("The conversion didn't produce a file. Try again."));
    hooks.onProgress?.(1);
    return new Blob([buffer], { type: "video/mp4" });
  } catch (e) {
    if (output.state !== "finalized" && output.state !== "canceled") await output.cancel().catch(() => {});
    if ((e as MediaError).code) throw e;
    throw fail("corrupt", msg("One of the files couldn't be read while exporting. It may be damaged, or use a format your browser can't decode."));
  } finally {
    for (const input of inputs.values()) input.dispose();
  }
}

/** A small picture of a video's first moment, for its block on the timeline. */
export async function thumbnail(file: File, at = 0): Promise<string | null> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) return null;
    const sink = new CanvasSink(track, { width: 160, height: Math.max(2, Math.round((160 * track.displayHeight) / track.displayWidth)), fit: "fill" });
    const wrapped = await sink.getCanvas(Math.max(at, await track.getFirstTimestamp()));
    if (!wrapped) return null;
    const c = wrapped.canvas as HTMLCanvasElement | OffscreenCanvas;
    if ("toDataURL" in c) return c.toDataURL("image/jpeg", 0.7);
    const blob = await c.convertToBlob({ type: "image/jpeg", quality: 0.7 });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  } finally {
    input.dispose();
  }
}
