"use client";

import { Download, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Field, Input, RadioCards, Slider } from "@/components/ui/forms";
import { usePdfFile } from "@/components/pages/pdf-intake";
import { PdfSummary } from "@/components/pages/pdf-summary";
import { PageCanvas, usePdfView } from "@/components/pdf/page-canvas";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";
import type { WorkerError } from "@/lib/worker-client";

type Angle = "45" | "0";
const PREVIEW = 260;

export default function WatermarkPdf() {
  const tr = useT();
  const toast = useToast();
  const { client, pdf, reading, error, setError, open, sample, reset } = usePdfFile("watermark-pdf");
  const { view } = usePdfView(pdf?.file ?? null);
  const [text, setText] = useState(() => tr("CONFIDENTIAL"));
  // The watermark's own colour, chosen by the user for their document.
  const [color, setColor] = useState("#c81e1e");
  const [opacity, setOpacity] = useState(20);
  const [angle, setAngle] = useState<Angle>("45");
  const [size, setSize] = useState(72);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; name: string; replaced: number } | null>(null);

  useEffect(() => {
    publishOutput("watermark-pdf", result ? { files: [new File([result.blob], result.name, { type: "application/pdf" })] } : null);
  }, [result]);

  async function run() {
    if (!pdf) return;
    setBusy(true);
    setError(null);
    try {
      const bytes = await pdf.file.arrayBuffer();
      const r = await client.call<{ bytes: Uint8Array; replaced: number }>("watermark", { bytes, text, size, color, opacity: opacity / 100, angle: Number(angle) }, { transfer: [bytes] });
      const res = { blob: new Blob([r.bytes as BlobPart], { type: "application/pdf" }), name: `${baseName(pdf.file.name)}-watermarked.pdf`, replaced: r.replaced };
      setResult(res);
      downloadBlob(res.blob, res.name);
      toast(tr("PDF downloaded"));
    } catch (e) {
      const err = e as WorkerError;
      if (err.code !== "cancelled") setError(err.message);
    } finally {
      setBusy(false);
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
        <DropZone title={tr("Drop a PDF to watermark")} accept={[".pdf", "application/pdf"]} acceptLabel={tr("One PDF · up to 200 MB")} onFiles={(f) => void open(f[0])} onSample={() => void sample(3, tr("Sample handbook"))} sampleLabel={tr("Try a 3-page sample")} />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const change = () => setResult(null);
  const page = view?.sizes[0];
  const scale = page ? PREVIEW / page.width : 1;

  return (
    <div className="flex flex-col gap-5">
      <PdfSummary name={pdf.file.name} size={pdf.file.size} pages={pdf.pages} />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-4">
          <Field label={tr("Watermark text")} error={!text.trim() ? tr("Type the watermark text.") : undefined}>
            {({ id, describedBy, invalid }) => <Input id={id} value={text} maxLength={60} aria-describedby={describedBy} aria-invalid={invalid || undefined} onChange={(e) => { setText(e.target.value); change(); }} />}
          </Field>
          <RadioCards<Angle> legend={tr("Direction")} name="angle" value={angle} onChange={(v) => { setAngle(v); change(); }} options={[
            { value: "45", label: tr("Diagonal") },
            { value: "0", label: tr("Horizontal") },
          ]} />
          <Slider label={tr("Size")} min={24} max={144} value={size} format={(v) => `${v} pt`} onChange={(e) => { setSize(Number(e.target.value)); change(); }} />
          <Slider label={tr("Opacity")} min={5} max={100} value={opacity} format={(v) => `${v}%`} onChange={(e) => { setOpacity(Number(e.target.value)); change(); }} />
          <label className="flex items-center gap-2 text-sm font-semibold">
            {tr("Colour")}
            <input type="color" value={color} onChange={(e) => { setColor(e.target.value); change(); }} className="h-9 w-12 cursor-pointer rounded border border-border-input bg-surface p-0.5" />
          </label>
        </div>
        {view && page && (
          <figure className="flex flex-col items-center gap-2 self-start rounded-lg bg-surface-2 p-4">
            <div className="relative overflow-hidden shadow-card">
              <PageCanvas view={view} index={0} width={PREVIEW} />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 font-sans font-bold whitespace-nowrap"
                style={{ color, opacity: opacity / 100, fontSize: Math.min(size, ((angle === "45" ? Math.hypot(page.width, page.height) : page.width) * 0.85) / Math.max(1, text.length * 0.62)) * scale, transform: `translate(-50%, -50%) rotate(${-Number(angle)}deg)` }}
              >
                {text}
              </span>
            </div>
            <figcaption className="text-xs text-muted">{tr("Preview of page {n}", { n: 1 })}</figcaption>
          </figure>
        )}
      </div>

      <div aria-live="polite">
        {error ? <StatusBar tone="error">{error}</StatusBar>
          : result ? (
            <StatusBar tone="success">
              {tr("Done: {size}. Saved as {name}.", { size: formatBytes(result.blob.size, tr.locale), name: result.name })}
              {result.replaced > 0 && " " + tr("{n} characters aren't in the PDF's built-in fonts and were written as “?”.", { n: result.replaced })}
            </StatusBar>
          ) : <StatusBar>{tr("The watermark goes on all {n} pages, over the content.", { n: pdf.pages })}</StatusBar>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" loading={busy} disabled={busy || !text.trim()} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => void run()}>{tr("Add watermark and download")}</Button>
        <Button variant="ghost" disabled={busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setResult(null); reset(); }}>{tr("Choose another PDF")}</Button>
      </div>
    </div>
  );
}
