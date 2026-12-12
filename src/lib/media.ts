"use client";

// Audio and video work with mediabunny, on top of the browser's own encoders (WebCodecs).
// Loaded only by the media tools.
import {
  ALL_FORMATS, AudioBufferSource, BlobSource, BufferTarget, CanvasSink, CanvasSource, Conversion, Input, Mp3OutputFormat,
  Mp4OutputFormat, OggOutputFormat, Output, QUALITY_HIGH, QUALITY_LOW, QUALITY_MEDIUM, WavOutputFormat, canEncodeAudio, canEncodeVideo,
  type AudioCodec, type Quality, type VideoCodec,
} from "mediabunny";
import { registerMp3Encoder } from "@mediabunny/mp3-encoder";
import { msg } from "@/lib/i18n";
import { makeCleaner, type Area, type CleanMode } from "@/lib/areas";

export type MediaInfo = { duration: number; width: number; height: number; hasVideo: boolean; hasAudio: boolean };
export type MediaError = { code: "unsupported" | "corrupt" | "cancelled" | "unknown"; message: string };

const fail = (code: MediaError["code"], message: string): MediaError => ({ code, message });

let mp3Ready = false;
async function ensureMp3() {
  if (mp3Ready) return;
  // Browsers can't encode MP3 themselves: a small WebAssembly encoder steps in.
  if (!(await canEncodeAudio("mp3"))) registerMp3Encoder();
  mp3Ready = true;
}

/** Duration, picture size and tracks of an audio or video file. */
export async function probe(file: Blob): Promise<MediaInfo> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const [video, audio] = await Promise.all([input.getPrimaryVideoTrack(), input.getPrimaryAudioTrack()]);
    if (!video && !audio) throw fail("corrupt", msg("No sound or picture was found in this file."));
    return {
      duration: await input.computeDuration(),
      width: video?.displayWidth ?? 0,
      height: video?.displayHeight ?? 0,
      hasVideo: !!video,
      hasAudio: !!audio,
    };
  } catch (e) {
    if ((e as MediaError).code) throw e;
    throw fail("corrupt", msg("This file couldn't be read. It may be damaged, or in a format your browser can't open."));
  } finally {
    input.dispose();
  }
}

/** The video and audio codecs this browser can write into an MP4, best first. */
export async function mp4Codecs(width = 1280, height = 720): Promise<{ video: VideoCodec | null; audio: AudioCodec | null }> {
  let video: VideoCodec | null = null;
  for (const c of ["avc", "hevc", "vp9", "av1"] as VideoCodec[]) {
    if (await canEncodeVideo(c, { width, height })) { video = c; break; }
  }
  let audio: AudioCodec | null = null;
  for (const c of ["aac", "opus"] as AudioCodec[]) {
    if (await canEncodeAudio(c)) { audio = c; break; }
  }
  return { video, audio };
}

export type AudioFormat = "mp3" | "wav" | "m4a" | "ogg";
export const AUDIO_TYPES: Record<AudioFormat, { mime: string; ext: string }> = {
  mp3: { mime: "audio/mpeg", ext: "mp3" },
  wav: { mime: "audio/wav", ext: "wav" },
  m4a: { mime: "audio/mp4", ext: "m4a" },
  ogg: { mime: "audio/ogg", ext: "ogg" },
};

export const QUALITY = { low: QUALITY_LOW, medium: QUALITY_MEDIUM, high: QUALITY_HIGH } satisfies Record<string, Quality>;

type Job = {
  file: Blob;
  onProgress?: (p: number) => void;
  /** Lets the caller stop the work; the promise then rejects with code "cancelled". */
  onStart?: (cancel: () => void) => void;
  trim?: { start?: number; end?: number };
};

async function run(job: Job, output: Output, options: Omit<Parameters<typeof Conversion.init>[0], "input" | "output">) {
  const input = new Input({ source: new BlobSource(job.file), formats: ALL_FORMATS });
  try {
    const conversion = await Conversion.init({ input, output, trim: job.trim, ...options });
    if (!conversion.isValid) {
      throw fail("unsupported", msg("Your browser can't convert this file. Try a recent Chrome, Edge, Safari or Firefox."));
    }
    conversion.onProgress = (p) => job.onProgress?.(p);
    let cancelled = false;
    job.onStart?.(() => { cancelled = true; void conversion.cancel(); });
    try {
      await conversion.execute();
    } catch (e) {
      if (cancelled) throw fail("cancelled", "Stopped.");
      throw e;
    }
    const buffer = (output.target as BufferTarget).buffer;
    if (!buffer) throw fail("unknown", msg("The conversion didn't produce a file. Try again."));
    return new Blob([buffer], { type: output.format.mimeType });
  } catch (e) {
    if ((e as MediaError).code) throw e;
    throw fail("corrupt", msg("This file couldn't be converted. It may be damaged, or use a format your browser can't decode."));
  } finally {
    input.dispose();
  }
}

/** Re-encodes a video as MP4: smaller picture, lower bit rate, or just a part of it. */
export async function convertVideo(job: Job & { maxSide?: number; quality?: Quality; keepAudio?: boolean; copyIfPossible?: boolean }) {
  const info = await probe(job.file);
  const scale = job.maxSide && Math.max(info.width, info.height) > job.maxSide ? job.maxSide / Math.max(info.width, info.height) : 1;
  // Even numbers: most encoders refuse odd sizes.
  const width = Math.max(2, Math.round((info.width * scale) / 2) * 2);
  const height = Math.max(2, Math.round((info.height * scale) / 2) * 2);
  const codecs = await mp4Codecs(width, height);
  if (info.hasVideo && !codecs.video) throw fail("unsupported", msg("Your browser can't encode video. Try a recent Chrome, Edge, Safari or Firefox."));
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  return run(job, output, {
    video: { width: scale < 1 ? width : undefined, height: scale < 1 ? height : undefined, codec: codecs.video ?? undefined, bitrate: job.quality, forceTranscode: !job.copyIfPossible },
    audio: job.keepAudio === false || !codecs.audio ? { discard: true } : { codec: codecs.audio, bitrate: job.quality ? QUALITY_MEDIUM : undefined },
  });
}

/** Hides marked areas on every frame of a video (a logo, a date, a caption) and saves it as MP4, sound unchanged. */
export async function cleanVideo(job: Job & { areas: Area[]; mode: CleanMode }) {
  const info = await probe(job.file);
  if (!info.hasVideo) throw fail("corrupt", msg("No picture was found in this file."));
  const width = Math.max(2, Math.floor(info.width / 2) * 2);
  const height = Math.max(2, Math.floor(info.height / 2) * 2);
  const codecs = await mp4Codecs(width, height);
  if (!codecs.video) throw fail("unsupported", msg("Your browser can't encode video. Try a recent Chrome, Edge, Safari or Firefox."));
  const canvas = new OffscreenCanvas(width, height);
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  const clean = makeCleaner(width, height, job.areas, job.mode);
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  return run(job, output, {
    video: {
      codec: codecs.video,
      bitrate: QUALITY_HIGH,
      forceTranscode: true,
      processedWidth: width,
      processedHeight: height,
      process: (sample) => {
        sample.draw(g, 0, 0, width, height);
        clean(g);
        return canvas;
      },
    },
    audio: codecs.audio ? { codec: codecs.audio } : { discard: true },
  });
}

/** Saves only the sound, in one of the audio formats. */
export async function convertAudio(job: Job & { format: AudioFormat; bitrate: number }) {
  const { format } = job;
  if (format === "mp3") await ensureMp3();
  const target = new BufferTarget();
  const output =
    format === "mp3" ? new Output({ format: new Mp3OutputFormat(), target })
      : format === "wav" ? new Output({ format: new WavOutputFormat(), target })
        : format === "ogg" ? new Output({ format: new OggOutputFormat(), target })
          : new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const codec: AudioCodec = format === "mp3" ? "mp3" : format === "wav" ? "pcm-s16" : format === "ogg" ? "opus" : "aac";
  if (format === "m4a" && !(await canEncodeAudio("aac"))) {
    throw fail("unsupported", msg("Your browser can't write M4A (AAC) audio. Choose MP3, WAV or Ogg instead."));
  }
  const blob = await run(job, output, {
    video: { discard: true },
    audio: { codec, bitrate: format === "wav" ? undefined : job.bitrate, forceTranscode: true },
  });
  return new Blob([blob], { type: AUDIO_TYPES[format].mime });
}

/** Grabs frames of a video and writes them as an animated GIF. */
export async function videoToGif(file: Blob, opts: { start: number; length: number; width: number; fps: number }, onProgress?: (p: number) => void, isStopped?: () => boolean) {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw fail("corrupt", msg("No picture was found in this video."));
    const width = Math.max(2, Math.round(opts.width / 2) * 2);
    const height = Math.max(2, Math.round((width * track.displayHeight) / track.displayWidth / 2) * 2);
    const sink = new CanvasSink(track, { width, height, fit: "fill" });
    const count = Math.max(1, Math.round(opts.length * opts.fps));
    const times = Array.from({ length: count }, (_, i) => opts.start + i / opts.fps);
    const gif = GIFEncoder();
    const delay = Math.round(1000 / opts.fps);
    let i = 0;
    for await (const frame of sink.canvasesAtTimestamps(times)) {
      if (isStopped?.()) throw fail("cancelled", "Stopped.");
      if (!frame) continue;
      const ctx = (frame.canvas as HTMLCanvasElement).getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
      const { data } = ctx.getImageData(0, 0, width, height);
      const palette = quantize(data, 256);
      gif.writeFrame(applyPalette(data, palette), width, height, { palette, delay });
      onProgress?.(++i / count);
    }
    gif.finish();
    return { blob: new Blob([gif.bytes() as BlobPart], { type: "image/gif" }), width, height, frames: i };
  } catch (e) {
    if ((e as MediaError).code) throw e;
    throw fail("corrupt", msg("This video couldn't be read. It may be damaged, or use a format your browser can't decode."));
  } finally {
    input.dispose();
  }
}

/** A short sample video with a moving shape and a tone, made on the spot, for the "try a sample" buttons. */
export async function sampleVideo(seconds = 4, label = "Atelino"): Promise<File> {
  const width = 640;
  const height = 360;
  const fps = 25;
  const codecs = await mp4Codecs(width, height);
  if (!codecs.video) throw fail("unsupported", msg("Your browser can't encode video. Try a recent Chrome, Edge, Safari or Firefox."));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d")!;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const video = new CanvasSource(canvas, { codec: codecs.video, bitrate: QUALITY_MEDIUM });
  output.addVideoTrack(video, { frameRate: fps });
  const audio = codecs.audio ? new AudioBufferSource({ codec: codecs.audio, bitrate: 96e3 }) : null;
  if (audio) output.addAudioTrack(audio);
  await output.start();
  // The sample's own picture: a document colour, not an interface colour.
  for (let i = 0; i < seconds * fps; i++) {
    const t = i / fps;
    g.fillStyle = "#14324a";
    g.fillRect(0, 0, width, height);
    g.fillStyle = "#f2b134";
    g.beginPath();
    g.arc(80 + ((width - 160) * t) / seconds, height / 2 + Math.sin(t * 3) * 80, 40, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ffffff";
    g.font = "600 28px sans-serif";
    g.fillText(`${label} · ${t.toFixed(1)} s`, 24, 44);
    await video.add(t, 1 / fps);
  }
  if (audio) {
    const rate = 48000;
    const ctx = new OfflineAudioContext(2, rate * seconds, rate);
    const osc = ctx.createOscillator();
    osc.frequency.value = 440;
    const gain = ctx.createGain();
    gain.gain.value = 0.15;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    await audio.add(await ctx.startRendering());
  }
  await output.finalize();
  return new File([(output.target as BufferTarget).buffer!], "sample-video.mp4", { type: "video/mp4" });
}

/** "1:05.3" from 65.3 seconds. */
export function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return `${m}:${rest.toFixed(1).padStart(4, "0")}`;
}

/** Reads "1:05.3", "65.3" or "65" back into seconds; null if it isn't a time. */
export function parseTime(text: string): number | null {
  const m = /^\s*(?:(\d+):)?(\d+(?:[.,]\d+)?)\s*$/.exec(text);
  if (!m) return null;
  return (m[1] ? Number(m[1]) * 60 : 0) + Number(m[2].replace(",", "."));
}
