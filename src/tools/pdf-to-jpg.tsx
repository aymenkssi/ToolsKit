"use client";

import { zipSync } from "fflate";
import { Download, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Field, Input, RadioCards, Slider } from "@/components/ui/forms";
import { usePdfFile } from "@/components/pages/pdf-intake";
import { PdfSummary } from "@/components/pages/pdf-summary";
import { PageCanvas, usePdfView } from "@/components/pdf/page-canvas";
import { pagesToImages } from "@/lib/pdf-view";
import { parseRanges } from "@/lib/pages";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";

type Format = "image/jpeg" | "image/png";
type Which = "all" | "some";
const DPI = ["72", "150", "300"] as const;

export default function PdfToJpg() {
  const tr = useT();
  const toast = useToast();
  const { pdf, reading, error, setError, open, sample, reset } = usePdfFile("pdf-to-jpg");
  const { view } = usePdfView(pdf?.file ?? null);
  const [format, setFormat] = useState<Format>("image/jpeg");
  const [dpi, setDpi] = useState<(typeof DPI)[number]>("150");
  const [quality, setQuality] = useState(85);
  const [which, setWhich] = useState<Which>("all");
  const [ranges, setRanges] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | undefined>();
  const [result, setResult] = useState<{ blob: Blob; name: string; count: number; single?: File } | null>(null);
  const stop = useRef<AbortController | null>(null);

  useEffect(() => {
    publishOutput("pdf-to-jpg", result?.single ? { files: [result.single] } : null);
  }, [result]);
  useEffect(() => () => stop.current?.abort(), []);

  const plan = pdf ? (which === "all" ? { ok: true as const, pages: Array.from({ length: pdf.pages }, (_, i) => i) } : (() => {
    const r = parseRanges(ranges, pdf.pages);
    return r.ok ? { ok: true as const, pages: [...new Set(r.groups.flat())].sort((a, b) => a - b) } : r;
  })()) : null;

  async function run() {
    if (!pdf || !plan?.ok) return;
    setBusy(true);
    setError(null);
    setResult(null);
    setProgress(0);
    stop.current = new AbortController();
    try {
      const bytes = await pdf.file.arrayBuffer();
      const images = await pagesToImages(bytes, plan.pages, { dpi: Number(dpi), type: format, quality: quality / 100 }, { onProgress: setProgress, signal: stop.current.signal });
      const ext = format === "image/png" ? "png" : "jpg";
      const base = baseName(pdf.file.name);
      const name = (i: number) => `${base}-page-${String(i + 1).padStart(String(pdf.pages).length, "0")}.${ext}`;
      let res: { blob: Blob; name: string; count: number; single?: File };
      if (images.length === 1) {
        const file = new File([images[0].blob], name(images[0].index), { type: format });
        res = { blob: file, name: file.name, count: 1, single: file };
      } else {
        const files: Record<string, Uint8Array> = {};
        for (const im of images) files[name(im.index)] = new Uint8Array(await im.blob.arrayBuffer());
        res = { blob: new Blob([zipSync(files, { level: 0 }) as BlobPart], { type: "application/zip" }), name: `${base}-images.zip`, count: images.length };
      }
      setResult(res);
      downloadBlob(res.blob, res.name);
      toast(res.count === 1 ? tr("Image downloaded") : tr("{n} images downloaded in one zip", { n: res.count }));
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError(tr("A page couldn't be turned into an image. The PDF may be damaged."));
    } finally {
      setBusy(false);
      setProgress(undefined);
    }
  }

  if (reading) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-border px-6 py-16 text-sm text-secondary">
        <p>{tr("Reading the PDF…")}</p>
        <div className="w-48"><ProgressBar label={tr("Reading the PDF")} /></div>
      </div>
    );
  }

  if (!pdf) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone title={tr("Drop a PDF to turn into images")} accept={[".pdf", "application/pdf"]} acceptLabel={tr("One PDF · up to 200 MB")} onFiles={(f) => void open(f[0])} onSample={() => void sample(3, tr("Sample handbook"))} sampleLabel={tr("Try a 3-page sample")} />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const count = plan?.ok ? plan.pages.length : 0;
  const first = view && plan?.ok && plan.pages.length ? plan.pages[0] : 0;
  const px = view ? Math.round((view.sizes[first].width * Number(dpi)) / 72) : 0;
  const pxH = view ? Math.round((view.sizes[first].height * Number(dpi)) / 72) : 0;
  const clear = () => setResult(null);

  return (
    <div className="flex flex-col gap-5">
      <PdfSummary name={pdf.file.name} size={pdf.file.size} pages={pdf.pages} />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-5">
          <RadioCards<Format> legend={tr("Format")} name="format" value={format} disabled={busy} onChange={(v) => { setFormat(v); clear(); }} options={[
            { value: "image/jpeg", label: "JPG", hint: tr("Smaller files, best for photos and scans") },
            { value: "image/png", label: "PNG", hint: tr("Sharp text and lines, larger files") },
          ]} />
          <RadioCards<(typeof DPI)[number]> legend={tr("Resolution")} name="dpi" value={dpi} columns={3} disabled={busy} onChange={(v) => { setDpi(v); clear(); }} options={[
            { value: "72", label: tr("Screen"), hint: "72 dpi" },
            { value: "150", label: tr("Standard"), hint: "150 dpi" },
            { value: "300", label: tr("Print"), hint: "300 dpi" },
          ]} />
          {format === "image/jpeg" && <Slider label={tr("Quality")} min={40} max={100} value={quality} format={(v) => `${v}%`} disabled={busy} onChange={(e) => { setQuality(Number(e.target.value)); clear(); }} />}
          <RadioCards<Which> legend={tr("Pages")} name="which" value={which} disabled={busy} onChange={(v) => { setWhich(v); clear(); }} options={[
            { value: "all", label: tr("All pages"), hint: tr("{n} pages", { n: pdf.pages }) },
            { value: "some", label: tr("Some pages"), hint: tr("Pick pages or ranges") },
          ]} />
          {which === "some" && (
            <Field label={tr("Pages")} hint={tr("For example 1, 3-5. This PDF has {n} pages.", { n: pdf.pages })} error={ranges.trim() && plan && !plan.ok ? plan.message : undefined}>
              {({ id, describedBy, invalid }) => <Input id={id} value={ranges} placeholder={tr("e.g. 1, 3-5")} aria-describedby={describedBy} aria-invalid={invalid || undefined} disabled={busy} onChange={(e) => { setRanges(e.target.value); clear(); }} />}
            </Field>
          )}
        </div>
        {view && (
          <figure className="flex flex-col items-center gap-2 self-start rounded-lg bg-surface-2 p-4">
            <PageCanvas view={view} index={first} width={180} className="shadow-card" />
            <figcaption className="text-xs text-muted tabular-nums">{tr("Page {n}", { n: first + 1 })} · {px} × {pxH} px</figcaption>
          </figure>
        )}
      </div>

      {busy && (
        <div className="flex items-center gap-3">
          <div className="flex-1"><ProgressBar value={progress} label={tr("Drawing pages")} /></div>
          <Button size="sm" variant="ghost" onClick={() => stop.current?.abort()}>{tr("Stop")}</Button>
        </div>
      )}
      {error && <StatusBar tone="error">{error}</StatusBar>}
      {result ? (
        <StatusBar tone="success">{tr(result.count === 1 ? "Done: {n} image, {size}. Saved as {name}." : "Done: {n} images, {size}. Saved as {name}.", { n: result.count, size: formatBytes(result.blob.size, tr.locale), name: result.name })}</StatusBar>
      ) : plan?.ok && !busy ? (
        <StatusBar>{count === 1 ? tr("You'll get one image.") : tr("You'll get {n} images, downloaded together in one zip.", { n: count })}</StatusBar>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {result ? (
          <Button variant="primary" icon={<Download className="size-4" aria-hidden="true" />} onClick={() => downloadBlob(result.blob, result.name)}>{tr("Download again")}</Button>
        ) : (
          <Button variant="primary" disabled={!plan?.ok || busy} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => void run()}>{tr("Convert and download")}</Button>
        )}
        <Button variant="ghost" disabled={busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setResult(null); setRanges(""); reset(); }}>{tr("Choose another PDF")}</Button>
      </div>
    </div>
  );
}
