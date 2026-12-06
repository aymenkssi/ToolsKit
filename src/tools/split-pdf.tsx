"use client";

import { Download, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Field, Input, RadioCards } from "@/components/ui/forms";
import { usePdfFile } from "@/components/pages/pdf-intake";
import { PdfSummary } from "@/components/pages/pdf-summary";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { chunks, parseRanges } from "@/lib/pages";
import type { WorkerError } from "@/lib/worker-client";

type Mode = "ranges" | "every" | "single";
type Result = { blob: Blob; name: string; count: number };

export default function SplitPdf() {
  const toast = useToast();
  const { client, pdf, reading, error, setError, open, sample, reset } = usePdfFile("split-pdf");
  const [mode, setMode] = useState<Mode>("ranges");
  const [ranges, setRanges] = useState("");
  const [every, setEvery] = useState("2");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | undefined>();
  const [result, setResult] = useState<Result | null>(null);

  const plan = useMemo(() => {
    if (!pdf) return null;
    if (mode === "single") return { ok: true as const, groups: chunks(pdf.pages, 1) };
    if (mode === "every") {
      const n = Number(every);
      if (!n || n < 1) return { ok: false as const, message: "Type how many pages go in each file." };
      return { ok: true as const, groups: chunks(pdf.pages, n) };
    }
    return parseRanges(ranges, pdf.pages);
  }, [pdf, mode, ranges, every]);

  useEffect(() => {
    publishOutput("split-pdf", result && result.count === 1 ? { files: [new File([result.blob], result.name, { type: "application/pdf" })] } : null);
  }, [result]);

  async function run() {
    if (!pdf || !plan?.ok) return;
    setBusy(true);
    setError(null);
    setProgress(0);
    try {
      const bytes = await pdf.file.arrayBuffer();
      const r = await client.call<{ name: string; bytes: Uint8Array; count: number }>(
        "split",
        { bytes, groups: plan.groups, base: baseName(pdf.file.name) },
        { transfer: [bytes], onProgress: setProgress },
      );
      const type = r.count === 1 ? "application/pdf" : "application/zip";
      const res = { blob: new Blob([r.bytes as BlobPart], { type }), name: r.name, count: r.count };
      setResult(res);
      downloadBlob(res.blob, res.name);
      toast(r.count === 1 ? "PDF downloaded" : `${r.count} PDFs downloaded in one zip`);
    } catch (e) {
      const err = e as WorkerError;
      if (err.code !== "cancelled") setError(err.message);
    } finally {
      setBusy(false);
      setProgress(undefined);
    }
  }

  if (reading) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-border px-6 py-16 text-sm text-secondary">
        <p>Reading the PDF…</p>
        <div className="w-48">
          <ProgressBar label="Reading the PDF" />
        </div>
      </div>
    );
  }

  if (!pdf) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone
          title="Drop a PDF to split"
          accept={[".pdf", "application/pdf"]}
          acceptLabel="One PDF · up to 200 MB"
          onFiles={(f) => void open(f[0])}
          onSample={() => void sample(6, "Sample handbook")}
          sampleLabel="Try a 6-page sample"
        />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const files = plan?.ok ? plan.groups.length : 0;
  const change = () => setResult(null);

  return (
    <div className="flex flex-col gap-5">
      <PdfSummary name={pdf.file.name} size={pdf.file.size} pages={pdf.pages} />
      <RadioCards<Mode>
        legend="How to split"
        name="mode"
        value={mode}
        columns={3}
        disabled={busy}
        onChange={(m) => { setMode(m); change(); }}
        options={[
          { value: "ranges", label: "Pick pages", hint: "Each range becomes a file" },
          { value: "every", label: "Fixed size", hint: "A new file every few pages" },
          { value: "single", label: "Every page", hint: "One file per page" },
        ]}
      />
      {mode === "ranges" && (
        <Field label="Pages" hint={`Separate files with commas. "8-" means page 8 to the end. This PDF has ${pdf.pages} pages.`} error={ranges.trim() && plan && !plan.ok ? plan.message : undefined}>
          {({ id, describedBy, invalid }) => (
            <Input id={id} value={ranges} placeholder="e.g. 1-3, 5, 8-" aria-describedby={describedBy} aria-invalid={invalid || undefined} onChange={(e) => { setRanges(e.target.value); change(); }} disabled={busy} />
          )}
        </Field>
      )}
      {mode === "every" && (
        <div className="w-full sm:w-64">
          <Field label="Pages per file">
            {({ id }) => <Input id={id} inputMode="numeric" value={every} onChange={(e) => { setEvery(e.target.value.replace(/\D/g, "").slice(0, 4)); change(); }} disabled={busy} />}
          </Field>
        </div>
      )}

      {plan?.ok && !result && (
        <StatusBar>
          You&apos;ll get {files} PDF{files === 1 ? "" : "s"}
          {files > 1 ? ", downloaded together in one zip" : ""}.
        </StatusBar>
      )}
      {busy && <ProgressBar value={progress} label="Splitting" />}
      {error && <StatusBar tone="error">{error}</StatusBar>}
      {result && (
        <StatusBar tone="success">
          Done: {result.count} PDF{result.count === 1 ? "" : "s"}, {formatBytes(result.blob.size)}. Saved as {result.name}.
        </StatusBar>
      )}

      <div className="flex flex-wrap gap-2">
        {result ? (
          <Button variant="primary" icon={<Download className="size-4" aria-hidden="true" />} onClick={() => downloadBlob(result.blob, result.name)}>
            Download again
          </Button>
        ) : (
          <Button variant="primary" icon={<Download className="size-4" aria-hidden="true" />} disabled={!plan?.ok || busy} onClick={run}>
            Split and download
          </Button>
        )}
        <Button variant="ghost" disabled={busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setResult(null); setRanges(""); reset(); }}>
          Choose another PDF
        </Button>
      </div>
    </div>
  );
}
