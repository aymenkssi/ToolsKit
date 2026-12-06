"use client";

import { Download, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Checkbox, Field, Input, RadioCards } from "@/components/ui/forms";
import { FORMAT_EXT, FORMAT_NAME, IMAGE_ACCEPT, IMAGE_LABEL, useEncode, useImageFile, useObjectUrl } from "@/components/pages/image-intake";
import { ImagePreview } from "@/components/pages/image-preview";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";

type Mode = "pixels" | "percent";
const PERCENTS = ["25", "50", "75", "150", "200"];
const digits = (v: string) => v.replace(/\D/g, "").slice(0, 5);

export default function ImageResizer() {
  const tr = useT();
  const toast = useToast();
  const { client, image, formats, error, open, sample, reset } = useImageFile("image-resizer");
  const [mode, setMode] = useState<Mode>("pixels");
  const [w, setW] = useState("");
  const [h, setH] = useState("");
  const [lock, setLock] = useState(true);
  const [percent, setPercent] = useState("50");

  // Fill the boxes with the real size when a new image arrives.
  const [seen, setSeen] = useState<File | null>(null);
  if (image && image.file !== seen) {
    setSeen(image.file);
    setW(String(image.width));
    setH(String(image.height));
  }

  const ratio = image ? image.height / image.width : 1;
  let size: { width: number; height: number } | null = null;
  if (image) {
    if (mode === "percent") {
      const p = Number(percent) / 100;
      if (p > 0) size = { width: Math.max(1, Math.round(image.width * p)), height: Math.max(1, Math.round(image.height * p)) };
    } else if (Number(w) > 0 && Number(h) > 0) size = { width: Number(w), height: Number(h) };
  }
  const type = image && formats.includes(image.type) ? image.type : "image/png";
  const enc = useEncode(client, image?.file ?? null, size ? { type, quality: 92, ...size } : null);
  const beforeUrl = useObjectUrl(image?.file ?? null);
  const afterUrl = useObjectUrl(enc.last?.blob ?? null);
  const name = image && size ? `${baseName(image.file.name)}-${size.width}x${size.height}.${FORMAT_EXT[type]}` : "";

  useEffect(() => {
    publishOutput("image-resizer", enc.out && !enc.busy && name ? { files: [new File([enc.out.blob], name, { type })] } : null);
  }, [enc.out, enc.busy, name, type]);

  if (!image) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone title={tr("Drop an image to resize")} accept={IMAGE_ACCEPT} acceptLabel={`${IMAGE_LABEL} · ${tr("up to 50 MB")}`} onFiles={(f) => void open(f[0])} onSample={() => void sample()} sampleLabel={tr("Try a sample image")} />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <RadioCards<Mode>
        legend={tr("Resize by")}
        name="mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: "pixels", label: tr("Exact size"), hint: tr("Width and height in pixels") },
          { value: "percent", label: tr("Percentage"), hint: tr("Scale both sides together") },
        ]}
      />
      {mode === "pixels" ? (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={tr("Width (px)")}>
              {({ id }) => (
                <Input id={id} inputMode="numeric" value={w} onChange={(e) => { const v = digits(e.target.value); setW(v); if (lock && v) setH(String(Math.max(1, Math.round(Number(v) * ratio)))); }} />
              )}
            </Field>
            <Field label={tr("Height (px)")}>
              {({ id }) => (
                <Input id={id} inputMode="numeric" value={h} onChange={(e) => { const v = digits(e.target.value); setH(v); if (lock && v) setW(String(Math.max(1, Math.round(Number(v) / ratio)))); }} />
              )}
            </Field>
          </div>
          <Checkbox label={tr("Keep proportions")} hint={tr("Changing one side updates the other")} checked={lock} onChange={(e) => setLock(e.target.checked)} />
        </div>
      ) : (
        <RadioCards legend={tr("Scale")} name="percent" value={percent} columns={4} onChange={setPercent} options={PERCENTS.map((p) => ({ value: p, label: `${p}%` }))} />
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ImagePreview src={beforeUrl} alt={tr("Original: {name}", { name: image.file.name })} caption={`${tr("Original")} · ${image.width} × ${image.height}`} meta={formatBytes(image.file.size, tr.locale)} />
        <ImagePreview src={afterUrl} alt={tr("Resized preview")} caption={size ? `${tr("New")} · ${size.width} × ${size.height}` : tr("New")} meta={enc.out ? formatBytes(enc.out.blob.size, tr.locale) : undefined} busy={enc.busy} />
      </div>
      {!size && <StatusBar>{tr("Type a width and a height above zero.")}</StatusBar>}
      {size && (size.width > image.width || size.height > image.height) && <StatusBar>{tr("Making an image bigger than its original adds no detail: it will look softer.")}</StatusBar>}
      {(enc.error || error) && <StatusBar tone="error">{enc.error ?? error}</StatusBar>}

      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          disabled={!enc.out || enc.busy || !size}
          icon={<Download className="size-4" aria-hidden="true" />}
          onClick={() => {
            if (!enc.out) return;
            downloadBlob(enc.out.blob, name);
            toast(tr("Resized image downloaded"));
          }}
        >
          {tr("Download {name}", { name: FORMAT_NAME[type] })}
        </Button>
        <Button variant="ghost" icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { enc.clear(); reset(); }}>
          {tr("Choose another image")}</Button>
      </div>
    </div>
  );
}
