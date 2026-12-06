"use client";

import { Download, FileVideo, Music, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Field, Input } from "@/components/ui/forms";
import { useIncoming } from "@/lib/incoming";
import { formatTime, parseTime, probe, sampleVideo, type MediaError, type MediaInfo } from "@/lib/media";
import { downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";

const MAX = 2 * 1024 * 1024 * 1024;
export const VIDEO_ACCEPT = ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", ".mp4", ".mov", ".webm", ".mkv", ".m4v"];
export const AUDIO_ACCEPT = ["audio/mpeg", "audio/wav", "audio/x-wav", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/ogg", "audio/flac", "audio/webm", ".mp3", ".wav", ".m4a", ".aac", ".ogg", ".oga", ".opus", ".flac"];

export type LoadedMedia = { file: File; info: MediaInfo };

/** One audio or video file in, measured with mediabunny. */
export function useMediaFile(slug: string) {
  const tr = useT();
  const [media, setMedia] = useState<LoadedMedia | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open(file: File) {
    setError(null);
    setMedia(null);
    if (file.size > MAX) {
      setError(tr("This file is {size}. The limit is {max}.", { size: formatBytes(file.size, tr.locale), max: formatBytes(MAX, tr.locale) }));
      return;
    }
    setReading(true);
    try {
      setMedia({ file, info: await probe(file) });
    } catch (e) {
      setError((e as MediaError).message);
    } finally {
      setReading(false);
    }
  }

  async function sample() {
    setError(null);
    setReading(true);
    try {
      const f = await sampleVideo(4, tr("Sample"));
      setReading(false);
      await open(f);
    } catch (e) {
      setError((e as MediaError).message ?? tr("Your browser can't encode video. Try a recent Chrome, Edge, Safari or Firefox."));
      setReading(false);
    }
  }

  useIncoming(slug, ({ files }) => {
    if (files[0]) void open(files[0]);
  });

  return { media, reading, error, setError, open, sample, reset: () => { setMedia(null); setError(null); } };
}

export function MediaDrop({ kind, title, onFile, onSample, error, reading }: { kind: "video" | "audio"; title: string; onFile: (f: File) => void; onSample?: () => void; error: string | null; reading: boolean }) {
  const tr = useT();
  if (reading) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-border px-6 py-16 text-sm text-secondary">
        <p>{tr("Reading the file…")}</p>
        <div className="w-48"><ProgressBar label={tr("Reading the file")} /></div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <DropZone
        title={title}
        accept={kind === "video" ? VIDEO_ACCEPT : AUDIO_ACCEPT}
        acceptLabel={(kind === "video" ? "MP4 · MOV · WebM · MKV" : "MP3 · WAV · M4A · Ogg · Opus · FLAC") + " · " + tr("up to 2 GB")}
        onFiles={(f) => onFile(f[0])}
        onSample={onSample}
        sampleLabel={onSample ? (kind === "video" ? tr("Try a 4-second sample video") : tr("Try a 4-second sample")) : undefined}
      />
      {error && <StatusBar tone="error">{error}</StatusBar>}
    </div>
  );
}

/** Name, size, length and picture size of the open file, with a button to pick another. */
export function MediaSummary({ media, onReset, disabled }: { media: LoadedMedia; onReset: () => void; disabled?: boolean }) {
  const tr = useT();
  const { file, info } = media;
  const Icon = info.hasVideo ? FileVideo : Music;
  return (
    <div className="flex items-center gap-3 rounded-md border border-border bg-surface px-3 py-2">
      <Icon className="size-5 shrink-0 text-muted" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold" title={file.name}>{file.name}</p>
        <p className="text-xs text-muted tabular-nums">
          {formatBytes(file.size, tr.locale)} · {formatTime(info.duration)}
          {info.hasVideo && ` · ${info.width} × ${info.height}`}
          {info.hasVideo && !info.hasAudio && ` · ${tr("no sound")}`}
        </p>
      </div>
      <Button size="sm" variant="ghost" disabled={disabled} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={onReset}>{tr("Choose another file")}</Button>
    </div>
  );
}

/** A time field that takes "1:05.3" or "65.3" and keeps its own text while being typed. */
export function TimeField({ label, value, onChange, max, hint }: { label: string; value: number; onChange: (s: number) => void; max: number; hint?: string }) {
  const tr = useT();
  const [text, setText] = useState<string | null>(null);
  const bad = text !== null && (parseTime(text) === null || parseTime(text)! > max + 0.05);
  return (
    <Field label={label} hint={hint} error={bad ? tr("Write a time such as 0:12.5, up to {max}.", { max: formatTime(max) }) : undefined}>
      {({ id, describedBy, invalid }) => (
        <Input
          id={id}
          inputMode="decimal"
          className="w-32 tabular-nums"
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          value={text ?? formatTime(value)}
          onChange={(e) => {
            setText(e.target.value);
            const s = parseTime(e.target.value);
            if (s !== null && s <= max + 0.05) onChange(Math.min(s, max));
          }}
          onBlur={() => setText(null)}
        />
      )}
    </Field>
  );
}

export type MediaResult = { blob: Blob; name: string; from: File; key: string };

/**
 * Runs one conversion at a time with progress and a Stop button. A result remembers the
 * file and settings it came from, so a download never hands over something out of date.
 */
export function useMediaJob(slug: string, current: { file: File | null; key: string }) {
  const tr = useT();
  const toast = useToast();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MediaResult | null>(null);
  const cancel = useRef<(() => void) | null>(null);
  const fresh = result && result.from === current.file && result.key === current.key ? result : null;

  useEffect(() => {
    publishOutput(slug, fresh ? { files: [new File([fresh.blob], fresh.name, { type: fresh.blob.type })] } : null);
  }, [slug, fresh]);
  useEffect(() => () => cancel.current?.(), []);

  async function start(name: string, work: (hooks: { onProgress: (p: number) => void; onStart: (stop: () => void) => void }) => Promise<Blob>) {
    if (!current.file) return;
    const from = current.file;
    const key = current.key;
    setError(null);
    setProgress(0);
    try {
      const blob = await work({ onProgress: (p) => setProgress(p), onStart: (stop) => { cancel.current = stop; } });
      setResult({ blob, name, from, key });
      downloadBlob(blob, name);
      toast(tr("File downloaded"));
    } catch (e) {
      const err = e as MediaError;
      if (err.code !== "cancelled") setError(err.message ?? tr("This file couldn't be converted. It may be damaged, or use a format your browser can't decode."));
    } finally {
      cancel.current = null;
      setProgress(null);
    }
  }

  return { busy: progress !== null, progress, error, setError, result: fresh, start, stop: () => cancel.current?.() };
}

/** Progress, errors and the finished file, under a media tool's settings. */
export function MediaStatus({ job, original, idle }: { job: ReturnType<typeof useMediaJob>; original: File; idle?: string }) {
  const tr = useT();
  const { result } = job;
  const change = result ? Math.round((1 - result.blob.size / original.size) * 100) : 0;
  return (
    <div className="flex flex-col gap-2">
      {job.busy && (
        <div className="flex items-center gap-3">
          <div className="flex-1"><ProgressBar value={job.progress || undefined} label={tr("Converting")} /></div>
          <Button size="sm" variant="ghost" onClick={job.stop}>{tr("Stop")}</Button>
        </div>
      )}
      <div aria-live="polite">
        {job.error ? (
          <StatusBar tone="error">{job.error}</StatusBar>
        ) : result ? (
          <StatusBar tone="success">
            {tr("Done: {size}. Saved as {name}.", { size: formatBytes(result.blob.size, tr.locale), name: result.name })}
            {change > 0 && " " + tr("{n}% smaller than the original.", { n: change })}
          </StatusBar>
        ) : idle ? (
          <StatusBar>{idle}</StatusBar>
        ) : null}
      </div>
      {result && (
        <div>
          <Button variant="secondary" icon={<Download className="size-4" aria-hidden="true" />} onClick={() => downloadBlob(result.blob, result.name)}>{tr("Download again")}</Button>
        </div>
      )}
    </div>
  );
}
