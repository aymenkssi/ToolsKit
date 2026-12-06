"use client";

import { Minimize2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, RadioCards } from "@/components/ui/forms";
import { useObjectUrl } from "@/components/pages/image-intake";
import { MediaDrop, MediaStatus, MediaSummary, useMediaFile, useMediaJob } from "@/components/pages/media-intake";
import { QUALITY, convertVideo } from "@/lib/media";
import { baseName } from "@/lib/output";
import { useT } from "@/lib/i18n/client";

type Preset = "small" | "medium" | "large";
const PRESETS: Record<Preset, { side: number; quality: keyof typeof QUALITY }> = {
  small: { side: 854, quality: "low" },
  medium: { side: 1280, quality: "medium" },
  large: { side: 1920, quality: "high" },
};

export default function CompressVideo() {
  const tr = useT();
  const { media, reading, error, open, sample, reset } = useMediaFile("compress-video");
  const [preset, setPreset] = useState<Preset>("medium");
  const [sound, setSound] = useState(true);
  const job = useMediaJob("compress-video", { file: media?.file ?? null, key: `${preset}-${sound}` });
  const url = useObjectUrl(job.result?.blob ?? null);

  if (!media) return <MediaDrop kind="video" title={tr("Drop a video to compress")} onFile={(f) => void open(f)} onSample={() => void sample()} error={error} reading={reading} />;

  const p = PRESETS[preset];
  return (
    <div className="flex flex-col gap-5">
      <MediaSummary media={media} onReset={reset} disabled={job.busy} />
      <RadioCards
        legend={tr("Size")}
        name="preset"
        columns={3}
        value={preset}
        disabled={job.busy}
        onChange={setPreset}
        options={[
          { value: "small", label: tr("Small"), hint: tr("Up to 480p, for chats and email") },
          { value: "medium", label: tr("Medium"), hint: tr("Up to 720p, good on any screen") },
          { value: "large", label: tr("Large"), hint: tr("Up to 1080p, for big screens") },
        ]}
      />
      {media.info.hasAudio && <Checkbox label={tr("Keep the sound")} checked={sound} disabled={job.busy} onChange={(e) => setSound(e.target.checked)} />}
      <div>
        <Button
          variant="primary"
          loading={job.busy}
          icon={<Minimize2 className="size-4" aria-hidden="true" />}
          onClick={() => void job.start(`${baseName(media.file.name)}-compressed.mp4`, (h) => convertVideo({ file: media.file, maxSide: p.side, quality: QUALITY[p.quality], keepAudio: sound, ...h }))}
        >
          {tr("Compress")}
        </Button>
      </div>
      <MediaStatus job={job} original={media.file} idle={tr("The video is encoded again by your browser, on your device. A long video can take a few minutes.")} />
      {url && <video src={url} controls className="max-h-96 w-full rounded-md bg-surface-2" aria-label={tr("Compressed video")} />}
    </div>
  );
}
