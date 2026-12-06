"use client";

import { Music } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusBar } from "@/components/ui/feedback";
import { RadioCards } from "@/components/ui/forms";
import { useObjectUrl } from "@/components/pages/image-intake";
import { MediaDrop, MediaStatus, MediaSummary, useMediaFile, useMediaJob } from "@/components/pages/media-intake";
import { convertAudio } from "@/lib/media";
import { baseName } from "@/lib/output";
import { useT } from "@/lib/i18n/client";

export default function VideoToMp3() {
  const tr = useT();
  const { media, reading, error, open, sample, reset } = useMediaFile("video-to-mp3");
  const [rate, setRate] = useState<"128" | "192" | "320">("192");
  const job = useMediaJob("video-to-mp3", { file: media?.file ?? null, key: rate });
  const url = useObjectUrl(job.result?.blob ?? null);

  if (!media) return <MediaDrop kind="video" title={tr("Drop a video to get its sound")} onFile={(f) => void open(f)} onSample={() => void sample()} error={error} reading={reading} />;

  return (
    <div className="flex flex-col gap-5">
      <MediaSummary media={media} onReset={reset} disabled={job.busy} />
      {!media.info.hasAudio ? (
        <StatusBar tone="error">{tr("This video has no sound to extract.")}</StatusBar>
      ) : (
        <>
          <RadioCards
            legend={tr("Quality")}
            name="rate"
            columns={3}
            value={rate}
            disabled={job.busy}
            onChange={setRate}
            options={[
              { value: "128", label: "128 kbit/s", hint: tr("Speech, podcasts") },
              { value: "192", label: "192 kbit/s", hint: tr("Music, good balance") },
              { value: "320", label: "320 kbit/s", hint: tr("Best quality, largest file") },
            ]}
          />
          <div>
            <Button
              variant="primary"
              loading={job.busy}
              icon={<Music className="size-4" aria-hidden="true" />}
              onClick={() => void job.start(`${baseName(media.file.name)}.mp3`, (h) => convertAudio({ file: media.file, format: "mp3", bitrate: Number(rate) * 1000, ...h }))}
            >
              {tr("Extract the MP3")}
            </Button>
          </div>
          <MediaStatus job={job} original={media.file} />
          {url && <audio src={url} controls className="w-full" aria-label={tr("Extracted sound")} />}
        </>
      )}
    </div>
  );
}
