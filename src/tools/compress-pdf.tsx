"use client";

import { Download, RotateCcw, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { RadioCards } from "@/components/ui/forms";
import { usePdfFile } from "@/components/pages/pdf-intake";
import { PdfSummary } from "@/components/pages/pdf-summary";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { loadPdfJs, rasterize, type PageImage } from "@/lib/pdf-raster";
import type { WorkerError } from "@/lib/worker-client";
import { useT } from "@/lib/i18n/client";

type Mode = "light" | "strong";
type Level = "small" | "balanced" | "sharp";
const LEVELS: Record<Level, { dpi: number; quality: number }> = {
  small: { dpi: 96, quality: 0.5 },
  balanced: { dpi: 120, quality: 0.65 },
  sharp: { dpi: 150, quality: 0.78 },
};

export default function CompressPdf() {
  const tr = useT();
  const toast = useToast();
  const { client, pdf, reading, error, setError, open, sample, reset } = usePdfFile("compress-pdf");
  const [mode, setMode] = useState<Mode>("light");
  const [level, setLevel] = useState<Level>("balanced");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | undefined>();
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null);
  const abort = useRef<AbortController | null>(null);

  // Strong mode needs pdf.js: load it now, while the network is surely there.
  useEffect(() => {
    void loadPdfJs();
  }, []);

  useEffect(() => {
    publishOutput("compress-pdf", result && result.blob.size < (pdf?.file.size ?? 0) ? { files: [new File([result.blob], result.name, { type: "application/pdf" })] } : null);
  }, [result, pdf]);

  async function run() {
    if (!pdf) return;
    setBusy(true);
    setError(null);
    setResult(null);
    setProgress(0);
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const buf = await pdf.file.arrayBuffer();
      let bytes: Uint8Array;
      if (mode === "light") {
        bytes = (await client.call<{ bytes: Uint8Array }>("compress-light", buf, { transfer: [buf] })).bytes;
      } else {
        const images = await rasterize(buf, LEVELS[level], { signal: ctrl.signal, onProgress: (p) => setProgress(p * 0.8) });
        bytes = (
          await client.call<{ bytes: Uint8Array }>("assemble", images, {
            transfer: images.map((i: PageImage) => i.jpeg.buffer as ArrayBuffer),
            onProgress: (p) => setProgress(0.8 + p * 0.2),
          })
        ).bytes;
      }
      setResult({ blob: new Blob([bytes as BlobPart], { type: "application/pdf" }), name: `${baseName(pdf.file.name)}-compressed.pdf` });
    } catch (e) {
      if ((e as DOMException).name === "AbortError" || (e as WorkerError).code === "cancelled") return;
      const msg = (e as WorkerError).message ?? String(e);
      setError(/password/i.test(msg) ? tr("This PDF is password-protected. Remove the password first.") : msg || tr("This PDF couldn't be compressed."));
    } finally {
      abort.current = null;
      setBusy(false);
      setProgress(undefined);
    }
  }

  function stop() {
    abort.current?.abort();
    client.cancel();
    client.warm();
  }

  if (reading) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-border px-6 py-16 text-sm text-secondary">
        <p>{tr("Reading the PDF…")}</p>
        <div className="w-48">
          <ProgressBar label={tr("Reading the PDF")} />
        </div>
      </div>
    );
  }

  if (!pdf) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone
          title={tr("Drop a PDF to make it smaller")}
          accept={[".pdf", "application/pdf"]}
          acceptLabel={tr("One PDF · up to 200 MB")}
          onFiles={(f) => void open(f[0])}
          onSample={() => void sample(3, tr("Sample report"))}
          sampleLabel={tr("Try a sample PDF")}
        />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const saved = result ? 1 - result.blob.size / pdf.file.size : 0;
  const smaller = result && result.blob.size < pdf.file.size;

  return (
    <div className="flex flex-col gap-5">
      <PdfSummary name={pdf.file.name} size={pdf.file.size} pages={pdf.pages} />
      <RadioCards<Mode>
        legend={tr("How to compress")}
        name="mode"
        value={mode}
        disabled={busy}
        onChange={(m) => { setMode(m); setResult(null); }}
        options={[
          { value: "light", label: tr("Tidy"), hint: tr("Keeps text sharp and selectable. Removes unused data. Best for documents made on a computer.") },
          { value: "strong", label: tr("Squeeze"), hint: tr("Turns each page into a photo. Much smaller for scans, but text can no longer be selected.") },
        ]}
      />
      {mode === "strong" && (
        <RadioCards<Level>
          legend={tr("Image quality")}
          name="level"
          value={level}
          columns={3}
          disabled={busy}
          onChange={(l) => { setLevel(l); setResult(null); }}
          options={[
            { value: "small", label: tr("Smallest"), hint: "96 dpi, fine on screen" },
            { value: "balanced", label: tr("Balanced"), hint: "120 dpi" },
            { value: "sharp", label: tr("Sharper"), hint: "150 dpi, better for print" },
          ]}
        />
      )}

      {busy && <ProgressBar value={progress} label={tr("Compressing")} />}
      {error && <StatusBar tone="error">{error}</StatusBar>}
      {result && smaller && (
        <StatusBar tone="success">
          <span className="inline-flex flex-wrap items-center gap-2">
            {formatBytes(pdf.file.size, tr.locale)} → {formatBytes(result.blob.size, tr.locale)} <Badge tone="success">−{Math.round(saved * 100)}%</Badge>
          </span>
        </StatusBar>
      )}
      {result && !smaller && (
        <StatusBar tone="error">
          {tr("This PDF is already compact: the new file is {size}, not smaller than your original.", { size: formatBytes(result.blob.size, tr.locale) })}{" "}{mode === "light" ? tr("Try Squeeze.") : tr("Keep your original.")}
        </StatusBar>
      )}

      <div className="flex flex-wrap gap-2">
        {busy ? (
          <Button variant="secondary" icon={<Square className="size-4" aria-hidden="true" />} onClick={stop}>
            {tr("Stop")}</Button>
        ) : smaller && result ? (
          <Button
            variant="primary"
            icon={<Download className="size-4" aria-hidden="true" />}
            onClick={() => {
              downloadBlob(result.blob, result.name);
              toast(tr("Compressed PDF downloaded"));
            }}
          >
            {tr("Download {name}", { name: formatBytes(result.blob.size, tr.locale) })}
          </Button>
        ) : (
          <Button variant="primary" onClick={run} disabled={!!result}>
            {tr("Compress")}</Button>
        )}
        <Button variant="ghost" disabled={busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setResult(null); reset(); }}>
          {tr("Choose another PDF")}</Button>
      </div>
    </div>
  );
}
