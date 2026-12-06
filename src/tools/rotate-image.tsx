"use client";

import { Download, FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { FORMAT_EXT, FORMAT_NAME, IMAGE_ACCEPT, IMAGE_LABEL, useImageFile, useObjectUrl } from "@/components/pages/image-intake";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";
import type { WorkerError } from "@/lib/worker-client";

export default function RotateImage() {
  const tr = useT();
  const toast = useToast();
  const { client, image, formats, error, setError, open, sample, reset } = useImageFile("rotate-image");
  const [turns, setTurns] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; name: string; width: number; height: number } | null>(null);
  const url = useObjectUrl(image?.file ?? null);

  const [seen, setSeen] = useState<File | null>(null);
  if (image && image.file !== seen) {
    setSeen(image.file);
    setTurns(0);
    setFlipH(false);
    setFlipV(false);
    setResult(null);
  }

  useEffect(() => {
    publishOutput("rotate-image", result ? { files: [new File([result.blob], result.name, { type: result.blob.type })] } : null);
  }, [result]);

  if (!image) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone title={tr("Drop an image to rotate")} accept={IMAGE_ACCEPT} acceptLabel={`${IMAGE_LABEL} · ${tr("up to 50 MB")}`} onFiles={(f) => void open(f[0])} onSample={() => void sample()} sampleLabel={tr("Try a sample image")} />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const type = formats.includes(image.type) ? image.type : "image/png";
  const q = ((turns % 4) + 4) % 4;
  const sideways = q % 2 === 1;
  const outW = sideways ? image.height : image.width;
  const outH = sideways ? image.width : image.height;
  const dirty = q !== 0 || flipH || flipV;
  const change = (fn: () => void) => { fn(); setResult(null); };

  // Fit the turned picture in a square box: scale it down when it lies sideways.
  const ratio = image.width / image.height;
  const fit = sideways ? Math.min(ratio, 1 / ratio) : 1;

  async function save() {
    if (!image) return;
    setBusy(true);
    setError(null);
    try {
      const out = await client.call<{ blob: Blob; width: number; height: number }>("transform", { file: image.file, type, quality: 92, turns: q, flipH, flipV });
      const name = `${baseName(image.file.name)}-rotated.${FORMAT_EXT[type]}`;
      setResult({ ...out, name });
      downloadBlob(out.blob, name);
      toast(tr("Image downloaded"));
    } catch (e) {
      setError((e as WorkerError).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div role="toolbar" aria-label={tr("Turn and flip")} className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => change(() => setTurns((t) => t - 1))}>{tr("Turn left")}</Button>
        <Button variant="secondary" icon={<RotateCw className="size-4" aria-hidden="true" />} onClick={() => change(() => setTurns((t) => t + 1))}>{tr("Turn right")}</Button>
        <Button variant="secondary" aria-pressed={flipH} icon={<FlipHorizontal2 className="size-4" aria-hidden="true" />} onClick={() => change(() => setFlipH((v) => !v))}>{tr("Mirror")}</Button>
        <Button variant="secondary" aria-pressed={flipV} icon={<FlipVertical2 className="size-4" aria-hidden="true" />} onClick={() => change(() => setFlipV((v) => !v))}>{tr("Upside down")}</Button>
        <Button variant="ghost" disabled={!dirty} icon={<Undo2 className="size-4" aria-hidden="true" />} onClick={() => change(() => { setTurns(0); setFlipH(false); setFlipV(false); })}>{tr("Start over")}</Button>
      </div>

      <figure className="flex flex-col gap-2">
        <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-border bg-surface-2 p-4">
          {url && (
            // eslint-disable-next-line @next/next/no-img-element -- local preview of the user's own file
            <img
              src={url}
              alt={tr("Preview of {name}", { name: image.file.name })}
              className="max-h-full max-w-full object-contain transition-transform duration-[var(--tk-motion-base)]"
              style={{ transform: `scale(${flipH ? -fit : fit}, ${flipV ? -fit : fit}) rotate(${q * 90}deg)` }}
            />
          )}
        </div>
        <figcaption className="flex justify-between text-sm">
          <span className="font-semibold">{q ? tr("Turned {deg}°", { deg: q * 90 }) : tr("Original orientation")}</span>
          <span className="text-muted tabular-nums">{outW} × {outH} px</span>
        </figcaption>
      </figure>

      <div aria-live="polite">
        {error ? <StatusBar tone="error">{error}</StatusBar>
          : result ? <StatusBar tone="success">{tr("Done: {size}. Saved as {name}.", { size: formatBytes(result.blob.size, tr.locale), name: result.name })}</StatusBar>
            : <StatusBar>{dirty ? tr("Saved as {format}, at full size.", { format: FORMAT_NAME[type] }) : tr("Turn or flip the image to start.")}</StatusBar>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" loading={busy} disabled={!dirty || busy} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => void save()}>{tr("Download {name}", { name: FORMAT_NAME[type] })}</Button>
        <Button variant="ghost" disabled={busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setResult(null); reset(); }}>{tr("Choose another image")}</Button>
      </div>
    </div>
  );
}
