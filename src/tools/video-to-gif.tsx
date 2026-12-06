"use client";

import { Clapperboard, Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { formatBytes } from "@/components/ui/files";
import { Field, Select } from "@/components/ui/forms";
import { useObjectUrl } from "@/components/pages/image-intake";
import { MediaDrop, MediaSummary, TimeField, useMediaFile } from "@/components/pages/media-intake";
import { formatTime, videoToGif, type MediaError } from "@/lib/media";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";

const LENGTHS = [1, 2, 3, 4, 5, 8, 10, 15];
const WIDTHS = [240, 320, 480, 640, 720];
const RATES = [5, 8, 10, 12, 15, 20];

export default function VideoToGif() {
  const tr = useT();
  const toast = useToast();
  const { media, reading, error, open, sample, reset } = useMediaFile("video-to-gif");
  const [opts, setOpts] = useState({ start: 0, length: 3, width: 480, fps: 10 });
  const [progress, setProgress] = useState<number | null>(null);
  const [fail, setFail] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; from: File; key: string; frames: number } | null>(null);
  const stopped = useRef(false);
  const key = JSON.stringify(opts);
  const fresh = result && result.from === media?.file && result.key === key ? result : null;
  const url = useObjectUrl(fresh?.blob ?? null);
  const name = media ? `${baseName(media.file.name)}.gif` : "animation.gif";

  useEffect(() => {
    publishOutput("video-to-gif", fresh ? { files: [new File([fresh.blob], name, { type: "image/gif" })] } : null);
  }, [fresh, name]);
  useEffect(() => () => { stopped.current = true; }, []);

  if (!media) return <MediaDrop kind="video" title={tr("Drop a video to turn into a GIF")} onFile={(f) => void open(f)} onSample={() => void sample()} error={error} reading={reading} />;

  const duration = media.info.duration;
  const length = Math.min(opts.length, Math.max(0.2, duration - opts.start));
  const set = (patch: Partial<typeof opts>) => setOpts({ ...opts, ...patch });

  async function make() {
    if (!media) return;
    stopped.current = false;
    setFail(null);
    setProgress(0);
    try {
      const r = await videoToGif(media.file, { ...opts, length }, setProgress, () => stopped.current);
      setResult({ blob: r.blob, from: media.file, key, frames: r.frames });
      toast(tr("GIF ready"));
    } catch (e) {
      const err = e as MediaError;
      if (err.code !== "cancelled") setFail(err.message);
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <MediaSummary media={media} onReset={reset} disabled={progress !== null} />
      {!media.info.hasVideo ? (
        <StatusBar tone="error">{tr("No picture was found in this video.")}</StatusBar>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-4">
            <TimeField label={tr("Start")} value={opts.start} max={Math.max(0, duration - 0.2)} onChange={(s) => set({ start: s })} />
            <Field label={tr("Length")}>
              {({ id }) => (
                <Select id={id} className="w-auto!" value={opts.length} onChange={(e) => set({ length: Number(e.target.value) })}>
                  {LENGTHS.map((v) => <option key={v} value={v}>{tr(v === 1 ? "{n} second" : "{n} seconds", { n: v })}</option>)}
                </Select>
              )}
            </Field>
            <Field label={tr("Width")}>
              {({ id }) => (
                <Select id={id} className="w-auto!" value={opts.width} onChange={(e) => set({ width: Number(e.target.value) })}>
                  {WIDTHS.map((v) => <option key={v} value={v}>{v} px</option>)}
                </Select>
              )}
            </Field>
            <Field label={tr("Frames a second")}>
              {({ id }) => (
                <Select id={id} className="w-auto!" value={opts.fps} onChange={(e) => set({ fps: Number(e.target.value) })}>
                  {RATES.map((v) => <option key={v} value={v}>{v}</option>)}
                </Select>
              )}
            </Field>
          </div>
          <p className="text-sm text-secondary tabular-nums">
            {tr("From {start} to {end}: {frames} frames.", { start: formatTime(opts.start), end: formatTime(opts.start + length), frames: Math.max(1, Math.round(length * opts.fps)) })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" loading={progress !== null} icon={<Clapperboard className="size-4" aria-hidden="true" />} onClick={() => void make()}>{tr("Make GIF")}</Button>
            {progress !== null && <Button variant="ghost" onClick={() => { stopped.current = true; }}>{tr("Stop")}</Button>}
          </div>
          {progress !== null && <ProgressBar value={progress || undefined} label={tr("Making the GIF")} />}
          <div aria-live="polite">
            {fail ? <StatusBar tone="error">{fail}</StatusBar> : fresh ? (
              <StatusBar tone="success">{tr("GIF of {frames} frames, {size}.", { frames: fresh.frames, size: formatBytes(fresh.blob.size, tr.locale) })}</StatusBar>
            ) : null}
          </div>
          {fresh && url && (
            <div className="flex flex-col items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- the GIF just made, from memory */}
              <img src={url} alt={tr("The GIF")} className="max-w-full rounded-md border border-border" />
              <Button variant="secondary" icon={<Download className="size-4" aria-hidden="true" />} onClick={() => downloadBlob(fresh.blob, name)}>{tr("Download the GIF")}</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
