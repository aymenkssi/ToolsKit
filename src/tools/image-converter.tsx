"use client";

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

const HINT: Record<string, string> = {
  "image/png": "Lossless, keeps transparency",
  "image/jpeg": "Opens everywhere, no transparency",
  "image/webp": "Small, good for the web",
  "image/avif": "Smallest, newer browsers",
};

export default function ImageConverter() {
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
        <DropZone title="Drop an image to convert" accept={IMAGE_ACCEPT} acceptLabel={`${IMAGE_LABEL} · up to 50 MB`} onFiles={(f) => void open(f[0])} onSample={() => void sample()} sampleLabel="Try a sample image" />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <RadioCards
        legend="Convert to"
        name="format"
        value={to}
        columns={4}
        onChange={setTarget}
        options={formats.map((f) => ({ value: f, label: FORMAT_NAME[f], hint: HINT[f] }))}
      />
      {!formats.includes("image/avif") && <p className="-mt-3 text-xs text-muted">AVIF isn&apos;t offered because this browser can&apos;t write it. It can still open AVIF files.</p>}
      <div className="w-full sm:w-72">
        <Slider label="Quality" value={quality} min={10} max={100} format={(v) => (lossy ? `${v}%` : "lossless")} disabled={!lossy} onChange={(e) => setQuality(Number(e.target.value))} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ImagePreview src={beforeUrl} alt={`Original: ${image.file.name}`} caption={`Original ${FORMAT_NAME[image.type] ?? ""}`} meta={formatBytes(image.file.size)} />
        <ImagePreview src={afterUrl} alt={`Converted to ${FORMAT_NAME[to]}`} caption={`New ${FORMAT_NAME[to]} · ${image.width} × ${image.height}`} meta={enc.out ? formatBytes(enc.out.blob.size) : undefined} busy={enc.busy} />
      </div>
      {image.type === "image/gif" && <StatusBar>Animated GIFs are converted from their first frame.</StatusBar>}
      {to === "image/jpeg" && image.type !== "image/jpeg" && <StatusBar>JPEG has no transparency: see-through areas become white.</StatusBar>}
      {(enc.error || error) && <StatusBar tone="error">{enc.error ?? error}</StatusBar>}

      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          disabled={!enc.out || enc.busy}
          icon={<Download className="size-4" aria-hidden="true" />}
          onClick={() => {
            if (!enc.out) return;
            downloadBlob(enc.out.blob, name);
            toast(`${FORMAT_NAME[to]} downloaded`);
          }}
        >
          Download {FORMAT_NAME[to]}
        </Button>
        <Button variant="ghost" icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { enc.clear(); setTarget(null); reset(); }}>
          Choose another image
        </Button>
      </div>
    </div>
  );
}
