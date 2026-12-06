"use client";

import { Download, MapPin, RotateCcw, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { FORMAT_EXT, IMAGE_ACCEPT, IMAGE_LABEL, useImageFile, useObjectUrl, type Encoded } from "@/components/pages/image-intake";
import { ImagePreview } from "@/components/pages/image-preview";
import { stripMetadata, type Found } from "@/lib/metadata";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";

type Clean = { file: File; blob: Blob; found: Found[]; how: "lossless" | "rotated" | "redrawn" };

export default function RemoveMetadata() {
  const tr = useT();
  const toast = useToast();
  const { client, image, formats, error, open, sample, reset } = useImageFile("remove-metadata");
  const [cleanState, setClean] = useState<Clean | null>(null);
  const [failedState, setFailed] = useState<{ file: File; message: string } | null>(null);
  // Results belong to one file: a new image shows nothing until it is cleaned.
  const clean = cleanState && cleanState.file === image?.file ? cleanState : null;
  const failed = failedState && failedState.file === image?.file ? failedState.message : null;
  const beforeUrl = useObjectUrl(image?.file ?? null);
  const afterUrl = useObjectUrl(clean?.blob ?? null);
  const outType = clean?.blob.type || "image/png";
  const name = image ? `${baseName(image.file.name)}-clean.${FORMAT_EXT[outType] ?? "png"}` : "";

  // Clean as soon as an image arrives: there are no settings to choose.
  useEffect(() => {
    if (!image) return;
    let live = true;
    const file = image.file;
    const done = (c: Clean | null, f: string | null = null) => {
      if (!live) return;
      setClean(c);
      setFailed(f ? { file, message: f } : null);
    };
    void (async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const r = stripMetadata(bytes, image.type);
      if (r.ok) return done({ file, blob: new Blob([r.bytes as BlobPart], { type: image.type }), found: r.found, how: "lossless" });
      if (r.reason === "corrupt") return done(null, tr("This file's structure is damaged, so its hidden data couldn't be removed safely."));
      // Rotated photos and formats we can't edit in place are redrawn from their pixels.
      const type = formats.includes(image.type) ? image.type : "image/png";
      try {
        const e = await client.call<Encoded>("encode", { file, type, quality: 92 });
        done({ file, blob: e.blob, found: r.found, how: r.reason === "rotated" ? "rotated" : "redrawn" });
      } catch (err) {
        done(null, (err as { message?: string }).message ?? tr("This image couldn't be opened."));
      }
    })();
    return () => {
      live = false;
    };
  }, [image, formats, client]);

  useEffect(() => {
    publishOutput("remove-metadata", clean ? { files: [new File([clean.blob], name, { type: clean.blob.type })] } : null);
  }, [clean, name]);

  if (!image) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone title={tr("Drop a photo to remove its hidden data")} accept={IMAGE_ACCEPT} acceptLabel={`${IMAGE_LABEL} · ${tr("up to 50 MB")}`} onFiles={(f) => void open(f[0])} onSample={() => void sample()} sampleLabel={tr("Try a sample image")} />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const gps = clean?.found.some((f) => f.kind === "gps");

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ImagePreview src={beforeUrl} alt={tr("Original: {name}", { name: image.file.name })} caption={tr("Original")} meta={formatBytes(image.file.size, tr.locale)} />
        <ImagePreview src={afterUrl} alt={tr("Cleaned image")} caption={tr("Without hidden data")} meta={clean ? formatBytes(clean.blob.size, tr.locale) : undefined} busy={!clean && !failed} />
      </div>

      {clean && (
        <section aria-labelledby="found" className="rounded-lg border border-border p-4">
          <h2 id="found" className="flex items-center gap-2 text-base">
            <ShieldCheck className="size-5 text-success" aria-hidden="true" />
            {clean.found.length ? tr("Removed from the file") : tr("No hidden data found")}
          </h2>
          {clean.found.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {clean.found.map((f, i) => (
                <li key={i}>
                  <Badge tone={f.kind === "gps" ? "danger" : "neutral"} icon={f.kind === "gps" ? MapPin : undefined}>
                    {tr(f.label)}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-muted">{tr("This image carried no camera, location or text data. Downloading gives you the same picture, unchanged.")}</p>
          )}
          {gps && <p className="mt-3 text-sm text-secondary">{tr("The original recorded where it was taken. The new file doesn't.")}</p>}
        </section>
      )}
      {clean?.how === "lossless" && clean.found.length > 0 && <StatusBar tone="success">{tr("Pixels untouched: only the hidden data was cut out")}{clean.found.length ? tr(" ({size} less)", { size: formatBytes(image.file.size - clean.blob.size, tr.locale) }) : ""}.</StatusBar>}
      {clean?.how === "rotated" && <StatusBar>{tr("This photo stores its rotation in the hidden data, so it was redrawn upright to keep it the right way up.")}</StatusBar>}
      {clean?.how === "redrawn" && <StatusBar>{tr("This format can't be edited in place, so the image was redrawn from its pixels, which leaves all hidden data behind.")}</StatusBar>}
      {failed && <StatusBar tone="error">{failed}</StatusBar>}

      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          disabled={!clean}
          icon={<Download className="size-4" aria-hidden="true" />}
          onClick={() => {
            if (!clean) return;
            downloadBlob(clean.blob, name);
            toast(tr("Clean copy downloaded"));
          }}
        >
          {tr("Download clean copy")}</Button>
        <Button variant="ghost" icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setClean(null); reset(); }}>
          {tr("Choose another image")}</Button>
      </div>
    </div>
  );
}
