"use client";

import { msg } from "@/lib/i18n";
import { Download, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { RadioCards, Slider } from "@/components/ui/forms";
import { FORMAT_EXT, FORMAT_NAME, IMAGE_ACCEPT, IMAGE_LABEL, useEncode, useImageFile, useObjectUrl } from "@/components/pages/image-intake";
import { ImagePreview } from "@/components/pages/image-preview";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";

const HINT: Record<string, string> = {
  "image/png": msg("Lossless, keeps transparency"),
  "image/jpeg": msg("Opens everywhere, no transparency"),
  "image/webp": msg("Small, good for the web"),
  "image/avif": msg("Smallest, newer browsers"),
};

export default function ImageConverter() {
  const tr = useT();
  const toast = useToast();
  const { client, image, formats, error, open, sample, reset } = useImageFile("image-converter");
  const [target, setTarget] = useState<string | null>(null);
  const [quality, setQuality] = useState(85);
  const to = target ?? (image?.type === "image/png" ? "image/jpeg" : "image/png");
  const lossy = to !== "image/png";
  const enc = useEncode(client, image?.file ?? null, image ? { type: to, quality: lossy ? quality : 100 } : null);
  const beforeUrl = useObjectUrl(image?.file ?? null);
  const afterUrl = useObjectUrl(enc.last?.blob ?? null);
  const name = image ? `${baseName(image.file.name)}.${FORMAT_EXT[to]}` : "";

  useEffect(() => {
    publishOutput("image-converter", enc.out && !enc.busy ? { files: [new File([enc.out.blob], name, { type: to })] } : null);
  }, [enc.out, enc.busy, name, to]);

  if (!image) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone title={tr("Drop an image to convert")} accept={IMAGE_ACCEPT} acceptLabel={`${IMAGE_LABEL} · ${tr("up to 50 MB")}`} onFiles={(f) => void open(f[0])} onSample={() => void sample()} sampleLabel={tr("Try a sample image")} />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <RadioCards
        legend={tr("Convert to")}
        name="format"
        value={to}
        columns={4}
        onChange={setTarget}
        options={formats.map((f) => ({ value: f, label: FORMAT_NAME[f], hint: tr(HINT[f]) }))}
      />
      {!formats.includes("image/avif") && <p className="-mt-3 text-xs text-muted">{tr("AVIF isn't offered because this browser can't write it. It can still open AVIF files.")}</p>}
      <div className="w-full sm:w-72">
        <Slider label={tr("Quality")} value={quality} min={10} max={100} format={(v) => (lossy ? `${v}%` : tr("lossless"))} disabled={!lossy} onChange={(e) => setQuality(Number(e.target.value))} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ImagePreview src={beforeUrl} alt={tr("Original: {name}", { name: image.file.name })} caption={tr("Original {format}", { format: FORMAT_NAME[image.type] ?? "" })} meta={formatBytes(image.file.size, tr.locale)} />
        <ImagePreview src={afterUrl} alt={tr("Converted to {format}", { format: FORMAT_NAME[to] })} caption={tr("New {format}", { format: FORMAT_NAME[to] }) + ` · ${image.width} × ${image.height}`} meta={enc.out ? formatBytes(enc.out.blob.size, tr.locale) : undefined} busy={enc.busy} />
      </div>
      {image.type === "image/gif" && <StatusBar>{tr("Animated GIFs are converted from their first frame.")}</StatusBar>}
      {to === "image/jpeg" && image.type !== "image/jpeg" && <StatusBar>{tr("JPEG has no transparency: see-through areas become white.")}</StatusBar>}
      {(enc.error || error) && <StatusBar tone="error">{enc.error ?? error}</StatusBar>}

      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          disabled={!enc.out || enc.busy}
          icon={<Download className="size-4" aria-hidden="true" />}
          onClick={() => {
            if (!enc.out) return;
            downloadBlob(enc.out.blob, name);
            toast(tr("{format} downloaded", { format: FORMAT_NAME[to] }));
          }}
        >
          {tr("Download {name}", { name: FORMAT_NAME[to] })}
        </Button>
        <Button variant="ghost" icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { enc.clear(); setTarget(null); reset(); }}>
          {tr("Choose another image")}</Button>
      </div>
    </div>
  );
}
