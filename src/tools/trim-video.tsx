"use client";

import { Scissors } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useObjectUrl } from "@/components/pages/image-intake";
import { MediaDrop, MediaStatus, MediaSummary, TimeField, useMediaFile, useMediaJob } from "@/components/pages/media-intake";
import { QUALITY, convertVideo, formatTime } from "@/lib/media";
import { baseName } from "@/lib/output";
import { useT } from "@/lib/i18n/client";

export default function TrimVideo() {
  const tr = useT();
  const { media, reading, error, open, sample, reset } = useMediaFile("trim-video");
  const [range, setRange] = useState<{ file: File; start: number; end: number } | null>(null);
  const player = useRef<HTMLVideoElement>(null);
  const url = useObjectUrl(media?.file ?? null);

  const duration = media?.info.duration ?? 0;
  const r = range && range.file === media?.file ? range : { file: media?.file ?? null, start: 0, end: duration };
  const set = (patch: Partial<{ start: number; end: number }>) => setRange({ ...r, ...patch, file: media!.file });
  const job = useMediaJob("trim-video", { file: media?.file ?? null, key: `${r.start.toFixed(2)}-${r.end.toFixed(2)}` });

  if (!media) return <MediaDrop kind="video" title={tr("Drop a video to trim")} onFile={(f) => void open(f)} onSample={() => void sample()} error={error} reading={reading} />;

  const valid = r.end - r.start >= 0.1;
  const now = () => player.current?.currentTime ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <MediaSummary media={media} onReset={reset} disabled={job.busy} />
      {url && media.info.hasVideo && <video ref={player} src={url} controls className="max-h-96 w-full rounded-md bg-surface-2" aria-label={tr("Your video")} />}
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex items-end gap-2">
          <TimeField label={tr("Start")} value={r.start} max={duration} onChange={(s) => set({ start: s })} />
          <Button variant="secondary" disabled={job.busy} onClick={() => set({ start: Math.min(now(), r.end) })}>{tr("Use the current moment")}</Button>
        </div>
        <div className="flex items-end gap-2">
          <TimeField label={tr("End")} value={r.end} max={duration} onChange={(s) => set({ end: s })} />
          <Button variant="secondary" disabled={job.busy} onClick={() => set({ end: Math.max(now(), r.start) })}>{tr("Use the current moment")}</Button>
        </div>
      </div>
      <p className="text-sm text-secondary tabular-nums">
        {valid ? tr("The clip lasts {length}.", { length: formatTime(r.end - r.start) }) : tr("The end must come at least a tenth of a second after the start.")}
      </p>
      <div>
        <Button
          variant="primary"
          loading={job.busy}
          disabled={!valid}
          icon={<Scissors className="size-4" aria-hidden="true" />}
          onClick={() => void job.start(`${baseName(media.file.name)}-trimmed.mp4`, (h) => convertVideo({ file: media.file, trim: { start: r.start, end: r.end }, quality: QUALITY.high, ...h }))}
        >
          {tr("Trim")}
        </Button>
      </div>
      <MediaStatus job={job} original={media.file} />
    </div>
  );
}
