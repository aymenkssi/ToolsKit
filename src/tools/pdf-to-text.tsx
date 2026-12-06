"use client";

import { Copy, Download, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone } from "@/components/ui/files";
import { Checkbox, Field, Textarea } from "@/components/ui/forms";
import { usePdfFile } from "@/components/pages/pdf-intake";
import { PdfSummary } from "@/components/pages/pdf-summary";
import { extractText } from "@/lib/pdf-view";
import { baseName, copyText, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { intlLocale } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";

export default function PdfToText() {
  const tr = useT();
  const toast = useToast();
  const { pdf, reading, error, setError, open, sample, reset } = usePdfFile("pdf-to-text");
  const [pages, setPages] = useState<string[] | null>(null);
  const [progress, setProgress] = useState<number | undefined>();
  const [marks, setMarks] = useState(false);

  // A new file: clear the old text while the new one is read.
  const [seen, setSeen] = useState<File | null>(null);
  if (pdf && pdf.file !== seen) {
    setSeen(pdf.file);
    setPages(null);
    setProgress(0);
  }

  useEffect(() => {
    if (!pdf) return;
    let alive = true;
    pdf.file.arrayBuffer().then((b) => extractText(b, (p) => alive && setProgress(p))).then(
      (p) => alive && setPages(p),
      () => alive && setError(tr("This file couldn't be read as a PDF. It may be damaged.")),
    ).finally(() => alive && setProgress(undefined));
    return () => { alive = false; };
  }, [pdf]); // eslint-disable-line react-hooks/exhaustive-deps -- runs once per file

  const text = useMemo(() => {
    if (!pages) return "";
    if (!marks) return pages.filter(Boolean).join("\n\n");
    return pages.map((p, i) => `${tr("— Page {n} —", { n: i + 1 })}\n${p}`).join("\n\n");
  }, [pages, marks, tr]);
  const empty = !!pages && pages.every((p) => !p.trim());

  useEffect(() => {
    publishOutput("pdf-to-text", text && !empty ? { text } : null);
  }, [text, empty]);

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
        <DropZone title={tr("Drop a PDF to get its text")} accept={[".pdf", "application/pdf"]} acceptLabel={tr("One PDF · up to 200 MB")} onFiles={(f) => void open(f[0])} onSample={() => void sample(3, tr("Sample handbook"))} sampleLabel={tr("Try a 3-page sample")} />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="flex flex-col gap-4">
      <PdfSummary
        name={pdf.file.name}
        size={pdf.file.size}
        pages={pdf.pages}
        action={<Button size="sm" variant="ghost" icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setPages(null); reset(); }}>{tr("Choose another PDF")}</Button>}
      />
      {progress !== undefined && <ProgressBar value={progress} label={tr("Reading the text")} />}
      <div className="flex flex-wrap items-center gap-3">
        <Checkbox label={tr("Mark where each page starts")} checked={marks} onChange={(e) => setMarks(e.target.checked)} />
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <Button variant="primary" disabled={!text || empty} icon={<Copy className="size-4" aria-hidden="true" />} onClick={async () => {
            const ok = await copyText(text);
            toast(ok ? tr("Copied to clipboard") : tr("Your browser blocked copying. Select the result and copy it."), ok ? "success" : "error");
          }}>{tr("Copy")}</Button>
          <Button variant="secondary" disabled={!text || empty} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), `${baseName(pdf.file.name)}.txt`)}>{tr("Download .txt")}</Button>
        </div>
      </div>
      <Field label={tr("Text of the PDF")}>
        {({ id }) => <Textarea id={id} rows={18} readOnly value={empty ? "" : text} placeholder={pages ? "" : tr("Reading the text…")} />}
      </Field>
      <div aria-live="polite">
        {error ? (
          <StatusBar tone="error">{error}</StatusBar>
        ) : empty ? (
          <StatusBar tone="error">{tr("No text found. This PDF is probably scanned pages (pictures of text), and reading those (OCR) isn't available yet.")}</StatusBar>
        ) : pages ? (
          <StatusBar tone="success">{tr("{words} words from {n} pages.", { words: words.toLocaleString(intlLocale(tr.locale)), n: pages.length })}</StatusBar>
        ) : null}
      </div>
    </div>
  );
}
