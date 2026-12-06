"use client";

import { AudioLines } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, RadioCards, Select } from "@/components/ui/forms";
import { useObjectUrl } from "@/components/pages/image-intake";
import { MediaDrop, MediaStatus, MediaSummary, TimeField, useMediaFile, useMediaJob } from "@/components/pages/media-intake";
import { AUDIO_TYPES, convertAudio, type AudioFormat } from "@/lib/media";
import { baseName } from "@/lib/output";
import { useT } from "@/lib/i18n/client";

const RATES = [64, 96, 128, 160, 192, 256, 320];

export default function AudioConverter() {
  const tr = useT();
  const { media, reading, error, open, sample, reset } = useMediaFile("audio-converter");
  const [format, setFormat] = useState<AudioFormat>("mp3");
  const [rate, setRate] = useState(192);
  const [range, setRange] = useState<{ file: File; start: number; end: number } | null>(null);
  const duration = media?.info.duration ?? 0;
  const r = range && range.file === media?.file ? range : { file: media?.file ?? null, start: 0, end: duration };
  const set = (patch: Partial<{ start: number; end: number }>) => setRange({ ...r, ...patch, file: media!.file });
  const job = useMediaJob("audio-converter", { file: media?.file ?? null, key: `${format}-${rate}-${r.start}-${r.end}` });
  const url = useObjectUrl(job.result?.blob ?? null);

  if (!media) return <MediaDrop kind="audio" title={tr("Drop an audio file to convert")} onFile={(f) => void open(f)} onSample={() => void sample()} error={error} reading={reading} />;

  const trimmed = r.start > 0 || r.end < duration - 0.05;
  const valid = r.end - r.start >= 0.1;

  return (
    <div className="flex flex-col gap-5">
      <MediaSummary media={media} onReset={reset} disabled={job.busy} />
      <RadioCards
        legend={tr("Format")}
        name="format"
        columns={4}
        value={format}
        disabled={job.busy}
        onChange={setFormat}
        options={[
          { value: "mp3", label: "MP3", hint: tr("Plays everywhere") },
          { value: "m4a", label: "M4A (AAC)", hint: tr("Apple devices, small files") },
          { value: "ogg", label: "Ogg (Opus)", hint: tr("Smallest for the same sound") },
          { value: "wav", label: "WAV", hint: tr("Uncompressed, for editing") },
        ]}
      />
      <div className="flex flex-wrap items-end gap-4">
        {format !== "wav" && (
          <Field label={tr("Quality")}>
            {({ id }) => (
              <Select id={id} className="w-auto!" value={rate} disabled={job.busy} onChange={(e) => setRate(Number(e.target.value))}>
                {RATES.map((v) => <option key={v} value={v}>{v} kbit/s</option>)}
              </Select>
            )}
          </Field>
        )}
        <TimeField label={tr("Start")} value={r.start} max={duration} onChange={(s) => set({ start: s })} />
        <TimeField label={tr("End")} value={r.end} max={duration} onChange={(s) => set({ end: s })} />
      </div>
      <div>
        <Button
          variant="primary"
          loading={job.busy}
          disabled={!valid || !media.info.hasAudio}
          icon={<AudioLines className="size-4" aria-hidden="true" />}
          onClick={() => void job.start(`${baseName(media.file.name)}.${AUDIO_TYPES[format].ext}`, (h) => convertAudio({ file: media.file, format, bitrate: rate * 1000, trim: trimmed ? { start: r.start, end: r.end } : undefined, ...h }))}
        >
          {tr("Convert")}
        </Button>
      </div>
      <MediaStatus job={job} original={media.file} />
      {url && <audio src={url} controls className="w-full" aria-label={tr("Converted sound")} />}
    </div>
  );
}
