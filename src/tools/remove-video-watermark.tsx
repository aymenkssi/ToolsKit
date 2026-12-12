"use client";

import { Plus, Trash2, Wand2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, RadioCards } from "@/components/ui/forms";
import { useObjectUrl } from "@/components/pages/image-intake";
import { AreaBoxes, newArea } from "@/components/pages/area-boxes";
import { MediaDrop, MediaStatus, MediaSummary, useMediaFile, useMediaJob } from "@/components/pages/media-intake";
import { useWidth } from "@/components/pdf/page-canvas";
import { makeCleaner, type Area, type CleanMode } from "@/lib/areas";
import { cleanVideo, formatTime } from "@/lib/media";
import { baseName } from "@/lib/output";
import { useT } from "@/lib/i18n/client";

export default function RemoveVideoWatermark() {
  const tr = useT();
  const { media, reading, error, open, sample, reset } = useMediaFile("remove-video-watermark");
  const url = useObjectUrl(media?.file ?? null);
  const [areas, setAreas] = useState<Area[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [mode, setMode] = useState<CleanMode>("fill");
  const [preview, setPreview] = useState(true);
  const [time, setTime] = useState(0);
  const [seen, setSeen] = useState<File | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [boxRef, boxWidth] = useWidth<HTMLDivElement>();

  if (media && media.file !== seen) {
    setSeen(media.file);
    setAreas([]);
    setSelected(null);
    setTime(0);
  }

  const key = useMemo(() => JSON.stringify([areas.map(({ x, y, w, h }) => [x, y, w, h]), mode]), [areas, mode]);
  const job = useMediaJob("remove-video-watermark", { file: media?.file ?? null, key });

  const W = media?.info.width ?? 0, H = media?.info.height ?? 0;
  // The preview works on a smaller copy of the frame; the export uses the full size.
  const pw = Math.max(2, Math.min(W, 960)), ph = Math.max(2, Math.round((pw * H) / Math.max(1, W)));
  const cleaner = useMemo(() => (pw && ph ? makeCleaner(pw, ph, areas, mode) : null), [pw, ph, areas, mode]);

  const draw = useCallback(() => {
    const v = video.current, c = canvas.current;
    if (!v || !c || v.readyState < 2) return;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(v, 0, 0, c.width, c.height);
    if (preview && cleaner) cleaner(g);
  }, [cleaner, preview]);

  useEffect(() => { draw(); }, [draw]);

  if (!media) {
    return <MediaDrop kind="video" title={tr("Drop a video to hide a watermark, a logo or a date")} onFile={(f) => void open(f)} onSample={() => void sample()} error={error} reading={reading} />;
  }

  const duration = media.info.duration;
  const shownW = Math.max(1, Math.min(boxWidth ? boxWidth - 24 : 1, W, (480 * W) / Math.max(1, H)));
  const shownH = (shownW * H) / Math.max(1, W);

  return (
    <div className="flex flex-col gap-5">
      <MediaSummary media={media} onReset={reset} disabled={job.busy} />
      {url && (
        <video
          ref={video}
          src={url}
          muted
          playsInline
          preload="auto"
          className="hidden"
          onLoadedData={draw}
          onSeeked={draw}
        />
      )}
      <div ref={boxRef} className="flex justify-center rounded-lg bg-surface-2 p-3">
        <div className="relative" style={{ width: shownW, height: shownH }}>
          <canvas ref={canvas} width={pw} height={ph} role="img" aria-label={tr("Frame at {time}", { time: formatTime(time) })} className="absolute inset-0 size-full" />
          <AreaBoxes areas={areas} onChange={setAreas} selected={selected} onSelect={setSelected} disabled={job.busy} label={tr("Boxes over the video")} />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="vw-time" className="text-sm font-semibold">{tr("Look at another moment")}</label>
        <div className="flex items-center gap-3">
          <input
            id="vw-time"
            type="range"
            min={0}
            max={Math.max(0.01, duration)}
            step={0.05}
            value={time}
            aria-valuetext={formatTime(time)}
            onChange={(e) => {
              const t = Number(e.target.value);
              setTime(t);
              if (video.current) video.current.currentTime = t;
            }}
            className="flex-1 cursor-pointer accent-accent"
          />
          <span className="font-mono text-sm text-secondary tabular-nums">{formatTime(time)} / {formatTime(duration)}</span>
        </div>
        <p className="text-xs text-muted">{tr("Check that the watermark stays inside the boxes all the way through: this tool hides marks that don't move.")}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" disabled={job.busy} icon={<Plus className="size-4" aria-hidden="true" />} onClick={() => { const a = newArea(); setAreas([...areas, a]); setSelected(a.id); }}>{tr("Add a box")}</Button>
        <Button size="sm" variant="ghost" disabled={job.busy || !selected} icon={<Trash2 className="size-4" aria-hidden="true" />} onClick={() => { setAreas(areas.filter((a) => a.id !== selected)); setSelected(null); }}>{tr("Delete the selected box")}</Button>
        <span className="text-sm text-secondary">{tr("Drag on the picture to draw a box around the watermark.")}</span>
      </div>

      <RadioCards
        legend={tr("How to hide it")}
        name="vw-mode"
        value={mode}
        onChange={setMode}
        disabled={job.busy}
        options={[
          { value: "fill", label: tr("Fill from around it"), hint: tr("Rebuilds the area from its edges. Best for a small logo or text.") },
          { value: "blur", label: tr("Blur"), hint: tr("Smears the area so it can't be read. Works on any size.") },
        ]}
      />
      <Checkbox label={tr("Show the result in the preview")} checked={preview} onChange={(e) => setPreview(e.target.checked)} />

      <div>
        <Button
          variant="primary"
          loading={job.busy}
          disabled={!areas.length}
          icon={<Wand2 className="size-4" aria-hidden="true" />}
          onClick={() => void job.start(`${baseName(media.file.name)}-clean.mp4`, (h) => cleanVideo({ file: media.file, areas, mode, ...h }))}
        >
          {tr("Remove and download the MP4")}
        </Button>
      </div>
      <MediaStatus job={job} original={media.file} idle={areas.length ? undefined : tr("Draw at least one box over the watermark.")} />
      <p className="text-xs text-muted">{tr("Only remove marks from videos you own or have permission to edit: a watermark often protects someone's work.")}</p>
    </div>
  );
}
