"use client";

import { Download, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, FileRow, formatBytes } from "@/components/ui/files";
import { RadioCards } from "@/components/ui/forms";
import { useIncoming } from "@/lib/incoming";
import { prepareImage } from "@/lib/image-prep";
import { publishOutput } from "@/lib/outbox";
import { baseName, downloadBlob } from "@/lib/output";
import { createWorkerClient, type WorkerError } from "@/lib/worker-client";
import type { PageSize } from "@/lib/pdf-edit";
import { useT } from "@/lib/i18n/client";

const ACCEPT = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/bmp", ".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"];
const MAX_TOTAL = 300 * 1024 * 1024;
type Orientation = "auto" | "portrait" | "landscape";
type Margin = "0" | "20" | "40";
type Item = { id: string; file: File };

export default function JpgToPdf() {
  const tr = useT();
  const toast = useToast();
  const client = useMemo(() => createWorkerClient(() => new Worker(new URL("../workers/pdf.worker.ts", import.meta.url), { type: "module" })), []);
  const [items, setItems] = useState<Item[]>([]);
  const [size, setSize] = useState<PageSize>("a4");
  const [orientation, setOrientation] = useState<Orientation>("auto");
  const [margin, setMargin] = useState<Margin>("20");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string; pages: number } | null>(null);

  useEffect(() => {
    client.warm();
    return () => client.cancel();
  }, [client]);

  const add = (files: File[]) => {
    setResult(null);
    setError(null);
    setItems((prev) => [...prev, ...files.map((file) => ({ id: crypto.randomUUID(), file }))]);
  };
  useIncoming("jpg-to-pdf", ({ files }) => {
    const imgs = files.filter((f) => f.type.startsWith("image/"));
    if (imgs.length) add(imgs);
  });

  useEffect(() => {
    publishOutput("jpg-to-pdf", result ? { files: [new File([result.blob], result.name, { type: "application/pdf" })] } : null);
  }, [result]);

  const total = items.reduce((n, i) => n + i.file.size, 0);
  const tooBig = total > MAX_TOTAL;

  async function run() {
    setBusy(true);
    setError(null);
    setProgress(0);
    try {
      const images = [];
      for (let i = 0; i < items.length; i++) {
        try {
          const im = await prepareImage(items[i].file, { max: 4000 });
          URL.revokeObjectURL(im.url);
          images.push({ bytes: im.bytes, mime: im.mime, width: im.width, height: im.height });
        } catch {
          throw { code: "corrupt", message: tr("“{name}” couldn't be opened as an image.", { name: items[i].file.name }) };
        }
        setProgress(((i + 1) / items.length) * 0.5);
      }
      const r = await client.call<{ bytes: Uint8Array; pages: number }>(
        "images",
        { images, size, orientation, margin: Number(margin) },
        { transfer: images.map((i) => i.bytes.buffer as ArrayBuffer), onProgress: (p) => setProgress(0.5 + p / 2) },
      );
      const name = items.length === 1 ? `${baseName(items[0].file.name)}.pdf` : "images.pdf";
      const res = { blob: new Blob([r.bytes as BlobPart], { type: "application/pdf" }), name, pages: r.pages };
      setResult(res);
      downloadBlob(res.blob, name);
      toast(tr("PDF downloaded"));
    } catch (e) {
      const err = e as WorkerError;
      if (err.code !== "cancelled") setError(err.message);
    } finally {
      setBusy(false);
      setProgress(undefined);
    }
  }

  const change = () => setResult(null);

  return (
    <div className="flex flex-col gap-5">
      <DropZone title={items.length ? tr("Add more images") : tr("Drop images to put in a PDF")} accept={ACCEPT} acceptLabel={tr("JPEG · PNG · WebP · GIF · BMP, one page each")} multiple onFiles={add} disabled={busy} />

      {items.length > 0 && (
        <>
          <ol className="flex flex-col gap-2" aria-label={tr("Images, in page order")}>
            {items.map((it, i) => (
              <FileRow
                key={it.id}
                name={it.file.name}
                size={it.file.size}
                meta={tr("Page {n}", { n: i + 1 })}
                status="ready"
                index={i}
                total={items.length}
                onMove={(d) => { change(); setItems((prev) => { const next = [...prev]; [next[i], next[i + d]] = [next[i + d], next[i]]; return next; }); }}
                onRemove={() => { change(); setItems((prev) => prev.filter((x) => x.id !== it.id)); }}
              />
            ))}
          </ol>

          <RadioCards<PageSize> legend={tr("Page size")} name="size" value={size} columns={3} disabled={busy} onChange={(v) => { setSize(v); change(); }} options={[
            { value: "a4", label: "A4", hint: "210 × 297 mm" },
            { value: "letter", label: tr("US Letter"), hint: "8.5 × 11 in" },
            { value: "fit", label: tr("Same as the image"), hint: tr("Each page fits its image") },
          ]} />
          {size !== "fit" && (
            <RadioCards<Orientation> legend={tr("Orientation")} name="orientation" value={orientation} columns={3} disabled={busy} onChange={(v) => { setOrientation(v); change(); }} options={[
              { value: "auto", label: tr("Automatic"), hint: tr("Wide images get wide pages") },
              { value: "portrait", label: tr("Portrait") },
              { value: "landscape", label: tr("Landscape") },
            ]} />
          )}
          <RadioCards<Margin> legend={tr("Margin")} name="margin" value={margin} columns={3} disabled={busy} onChange={(v) => { setMargin(v); change(); }} options={[
            { value: "0", label: tr("None") },
            { value: "20", label: tr("Small"), hint: "7 mm" },
            { value: "40", label: tr("Large"), hint: "14 mm" },
          ]} />

          {busy && <ProgressBar value={progress} label={tr("Making the PDF")} />}
          <div aria-live="polite">
            {error ? (
              <StatusBar tone="error">{error}</StatusBar>
            ) : tooBig ? (
              <StatusBar tone="error">{tr("These images add up to {size}. The limit is {max}.", { size: formatBytes(total, tr.locale), max: formatBytes(MAX_TOTAL, tr.locale) })}</StatusBar>
            ) : result ? (
              <StatusBar tone="success">{tr("Done: {n} pages, {size}. Saved as {name}.", { n: result.pages, size: formatBytes(result.blob.size, tr.locale), name: result.name })}</StatusBar>
            ) : (
              <StatusBar>{tr(items.length === 1 ? "{n} image, {n} page." : "{n} images, one page each.", { n: items.length })}</StatusBar>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" loading={busy} disabled={busy || tooBig} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => void run()}>{tr("Make the PDF")}</Button>
            <Button variant="ghost" disabled={busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setItems([]); setResult(null); setError(null); }}>{tr("Start over")}</Button>
          </div>
        </>
      )}
    </div>
  );
}
