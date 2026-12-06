"use client";

import { Download, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Checkbox, Field, Input, Select } from "@/components/ui/forms";
import { usePdfFile } from "@/components/pages/pdf-intake";
import { PdfSummary } from "@/components/pages/pdf-summary";
import { PageCanvas, usePdfView } from "@/components/pdf/page-canvas";
import { pageLabel, type NumberPosition } from "@/lib/pdf-edit";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { msg } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";
import type { WorkerError } from "@/lib/worker-client";

const POSITIONS: { value: NumberPosition; label: string }[] = [
  { value: "bottom-center", label: msg("Bottom, centre") },
  { value: "bottom-right", label: msg("Bottom, right") },
  { value: "bottom-left", label: msg("Bottom, left") },
  { value: "top-center", label: msg("Top, centre") },
  { value: "top-right", label: msg("Top, right") },
  { value: "top-left", label: msg("Top, left") },
];
const FORMATS = [msg("{n}"), msg("{n} / {total}"), msg("Page {n}"), msg("Page {n} of {total}")];
const MARGIN = 28;
const PREVIEW = 240;

export default function AddPageNumbers() {
  const tr = useT();
  const toast = useToast();
  const { client, pdf, reading, error, setError, open, sample, reset } = usePdfFile("add-page-numbers");
  const { view } = usePdfView(pdf?.file ?? null);
  const [position, setPosition] = useState<NumberPosition>("bottom-center");
  const [format, setFormat] = useState(1);
  const [start, setStart] = useState("1");
  const [size, setSize] = useState("11");
  const [skipFirst, setSkipFirst] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null);

  useEffect(() => {
    publishOutput("add-page-numbers", result ? { files: [new File([result.blob], result.name, { type: "application/pdf" })] } : null);
  }, [result]);

  // The template in the reader's language, with its slots left for each page.
  const template = tr(FORMATS[format], { n: "{n}", total: "{total}" });
  const first = Math.max(1, Number(start) || 1);
  const fontSize = Math.min(48, Math.max(6, Number(size) || 11));

  async function run() {
    if (!pdf) return;
    setBusy(true);
    setError(null);
    try {
      const bytes = await pdf.file.arrayBuffer();
      const r = await client.call<{ bytes: Uint8Array }>("numbers", { bytes, template, start: first, position, size: fontSize, skipFirst, margin: MARGIN }, { transfer: [bytes] });
      const res = { blob: new Blob([r.bytes as BlobPart], { type: "application/pdf" }), name: `${baseName(pdf.file.name)}-numbered.pdf` };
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
        <DropZone title={tr("Drop a PDF to number its pages")} accept={[".pdf", "application/pdf"]} acceptLabel={tr("One PDF · up to 200 MB")} onFiles={(f) => void open(f[0])} onSample={() => void sample(6, tr("Sample handbook"))} sampleLabel={tr("Try a 6-page sample")} />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const change = () => setResult(null);
  const previewPage = skipFirst && pdf.pages > 1 ? 1 : 0;
  const total = first + (skipFirst ? pdf.pages - 1 : pdf.pages) - 1;
  const label = pageLabel(template, first, total);
  const sizeOf = view?.sizes[previewPage];
  const scale = sizeOf ? PREVIEW / sizeOf.width : 1;
  const [v, h] = position.split("-");

  return (
    <div className="flex flex-col gap-5">
      <PdfSummary name={pdf.file.name} size={pdf.file.size} pages={pdf.pages} />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_auto]">
        <div className="grid grid-cols-1 content-start gap-4 sm:grid-cols-2">
          <Field label={tr("Position")}>
            {({ id }) => (
              <Select id={id} value={position} onChange={(e) => { setPosition(e.target.value as NumberPosition); change(); }}>
                {POSITIONS.map((p) => <option key={p.value} value={p.value}>{tr(p.label)}</option>)}
              </Select>
            )}
          </Field>
          <Field label={tr("Format")}>
            {({ id }) => (
              <Select id={id} value={format} onChange={(e) => { setFormat(Number(e.target.value)); change(); }}>
                {FORMATS.map((f, i) => <option key={f} value={i}>{pageLabel(tr(f, { n: "{n}", total: "{total}" }), 1, pdf.pages)}</option>)}
              </Select>
            )}
          </Field>
          <Field label={tr("First number")}>
            {({ id }) => <Input id={id} inputMode="numeric" value={start} onChange={(e) => { setStart(e.target.value.replace(/\D/g, "").slice(0, 5)); change(); }} />}
          </Field>
          <Field label={tr("Text size (pt)")}>
            {({ id }) => <Input id={id} inputMode="numeric" value={size} onChange={(e) => { setSize(e.target.value.replace(/\D/g, "").slice(0, 2)); change(); }} />}
          </Field>
          <div className="sm:col-span-2">
            <Checkbox label={tr("Leave the first page without a number")} hint={tr("For a cover: numbering starts on page 2")} checked={skipFirst} onChange={(e) => { setSkipFirst(e.target.checked); change(); }} />
          </div>
        </div>
        {view && sizeOf && (
          <figure className="flex flex-col items-center gap-2 self-start rounded-lg bg-surface-2 p-4">
            <div className="relative shadow-card">
              <PageCanvas view={view} index={previewPage} width={PREVIEW} />
              <span
                className="absolute font-sans text-text whitespace-nowrap"
                style={{
                  fontSize: fontSize * scale,
                  lineHeight: 1,
                  [v]: MARGIN * scale,
                  ...(h === "center" ? { left: "50%", transform: "translateX(-50%)" } : { [h]: MARGIN * scale }),
                }}
              >
                {label}
              </span>
            </div>
            <figcaption className="text-xs text-muted">{tr("Preview of page {n}", { n: previewPage + 1 })}</figcaption>
          </figure>
        )}
      </div>

      <div aria-live="polite">
        {error ? <StatusBar tone="error">{error}</StatusBar>
          : result ? <StatusBar tone="success">{tr("Done: {size}. Saved as {name}.", { size: formatBytes(result.blob.size, tr.locale), name: result.name })}</StatusBar>
            : <StatusBar>{tr("Pages will read {first} to {last}.", { first: label, last: pageLabel(template, total, total) })}</StatusBar>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" loading={busy} disabled={busy} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => void run()}>{tr("Add numbers and download")}</Button>
        <Button variant="ghost" disabled={busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setResult(null); reset(); }}>{tr("Choose another PDF")}</Button>
      </div>
    </div>
  );
}
