"use client";

import { Download, RotateCcw, ScanText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Checkbox } from "@/components/ui/forms";
import { usePdfFile } from "@/components/pages/pdf-intake";
import { PdfSummary } from "@/components/pages/pdf-summary";
import { createOcr, scanSample, type OcrLang } from "@/lib/ocr";
import { openView } from "@/lib/pdf-view";
import type { ImagesIn, TextLayerPage } from "@/lib/pdf-edit";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";
import type { WorkerError } from "@/lib/worker-client";
import { OcrLanguage } from "./image-to-text";

const DPI = 300;
const MAX_SIDE = 4200;

export default function OcrPdf() {
  const tr = useT();
  const toast = useToast();
  const { client, pdf, reading, error, setError, open, reset } = usePdfFile("ocr-pdf");
  const [lang, setLang] = useState<OcrLang>(tr.locale === "fr" ? "fra" : "eng");
  const [redo, setRedo] = useState(false);
  const [state, setState] = useState<{ page: number; of: number; part: number } | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string; read: number; skipped: number; text: string } | null>(null);
  const stop = useRef(false);

  const [seen, setSeen] = useState<File | null>(null);
  if (pdf && pdf.file !== seen) {
    setSeen(pdf.file);
    setResult(null);
  }

  useEffect(() => {
    publishOutput("ocr-pdf", result ? { files: [new File([result.blob], result.name, { type: "application/pdf" })] } : null);
  }, [result]);
  useEffect(() => () => { stop.current = true; }, []);

  async function run() {
    if (!pdf) return;
    setError(null);
    setResult(null);
    stop.current = false;
    setState({ page: 0, of: pdf.pages, part: 0 });
    let ocr: Awaited<ReturnType<typeof createOcr>> | null = null;
    const bytes = await pdf.file.arrayBuffer();
    const view = await openView(bytes);
    const canvas = document.createElement("canvas");
    try {
      let current = 0;
      ocr = await createOcr(lang, (p) => setState((s) => (s ? { ...s, page: current, part: p } : s)));
      const pages: TextLayerPage[] = [];
      const texts: string[] = [];
      let skipped = 0;
      for (let i = 0; i < pdf.pages; i++) {
        if (stop.current) throw { code: "cancelled" };
        current = i;
        setState({ page: i, of: pdf.pages, part: 0 });
        const page = await view.doc.getPage(i + 1);
        // Pages that already carry text (typed, not scanned) are left as they are.
        const own = await page.getTextContent();
        const ownText = own.items.map((t) => ("str" in t ? t.str : "")).join("").trim();
        if (!redo && ownText.length > 20) {
          skipped++;
          texts.push("");
          page.cleanup();
          continue;
        }
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(DPI / 72, MAX_SIDE / Math.max(base.width, base.height));
        const vp = page.getViewport({ scale });
        canvas.width = Math.ceil(vp.width);
        canvas.height = Math.ceil(vp.height);
        await page.render({ canvas, viewport: vp, background: "white" }).promise;
        page.cleanup();
        const found = await ocr.read(canvas);
        pages.push({ index: i, scale, words: found.words });
        texts.push(found.text);
      }
      const r = await client.call<{ bytes: Uint8Array; words: number }>("textlayer", { bytes, pages }, { transfer: [bytes] });
      const res = {
        blob: new Blob([r.bytes as BlobPart], { type: "application/pdf" }),
        name: `${baseName(pdf.file.name)}-searchable.pdf`,
        read: pages.length,
        skipped,
        text: texts.map((t, i) => `${tr("— Page {n} —", { n: i + 1 })}\n${t}`).join("\n\n"),
      };
      setResult(res);
      downloadBlob(res.blob, res.name);
      toast(tr("PDF downloaded"));
    } catch (e) {
      const err = e as WorkerError;
      if (err.code !== "cancelled") setError(err.message ?? tr("The text couldn't be read. Try again, or try a sharper picture."));
    } finally {
      canvas.width = canvas.height = 0;
      await ocr?.stop();
      await view.destroy();
      setState(null);
    }
  }

  async function sample() {
    const pages = [
      [tr("Meeting notes"), tr("The new office opens on 12 May."), tr("Desks arrive the week before."), tr("Everyone gets a key on the first day.")],
      [tr("Budget"), tr("Furniture: 4,200 euros."), tr("Moving company: 1,150 euros."), tr("Total approved by the board.")],
    ];
    const images: ImagesIn["images"] = [];
    for (const lines of pages) {
      const b = await scanSample(lines);
      images.push({ bytes: new Uint8Array(await b.arrayBuffer()), mime: "image/jpeg", width: 1240, height: 1754 });
    }
    const r = await client.call<{ bytes: Uint8Array }>("images", { images, size: "a4", orientation: "portrait", margin: 0 } satisfies ImagesIn);
    await open(new File([r.bytes as BlobPart], "sample-scan.pdf", { type: "application/pdf" }));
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
        <DropZone title={tr("Drop a scanned PDF")} accept={[".pdf", "application/pdf"]} acceptLabel={tr("One PDF · up to 200 MB")} onFiles={(f) => void open(f[0])} onSample={() => void sample()} sampleLabel={tr("Try a 2-page scanned sample")} />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const busy = state !== null;
  const overall = state ? (state.page + state.part) / state.of : 0;

  return (
    <div className="flex flex-col gap-4">
      <PdfSummary
        name={pdf.file.name}
        size={pdf.file.size}
        pages={pdf.pages}
        action={<Button size="sm" variant="ghost" disabled={busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setResult(null); reset(); }}>{tr("Choose another PDF")}</Button>}
      />
      <div className="flex flex-wrap items-end gap-4">
        <OcrLanguage value={lang} onChange={(v) => { setLang(v); setResult(null); }} disabled={busy} />
        <Checkbox className="pb-2" label={tr("Also read pages that already have text")} checked={redo} disabled={busy} onChange={(e) => { setRedo(e.target.checked); setResult(null); }} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" loading={busy} icon={<ScanText className="size-4" aria-hidden="true" />} onClick={() => void run()}>{tr("Make it searchable")}</Button>
        {busy && <Button variant="ghost" onClick={() => { stop.current = true; }}>{tr("Stop")}</Button>}
      </div>
      {state && (
        <ProgressBar
          value={overall || undefined}
          label={state.page === 0 && state.part === 0 ? tr("Loading the reader (about 5 MB, once)") : tr("Reading page {n} of {total}", { n: state.page + 1, total: state.of })}
        />
      )}
      <div aria-live="polite" className="flex flex-col gap-2">
        {error ? (
          <StatusBar tone="error">{error}</StatusBar>
        ) : result ? (
          <StatusBar tone="success">
            {tr("Done: {size}. Saved as {name}.", { size: formatBytes(result.blob.size, tr.locale), name: result.name })}{" "}
            {tr(result.read === 1 ? "{n} page read." : "{n} pages read.", { n: result.read })}
            {result.skipped > 0 && " " + tr(result.skipped === 1 ? "{n} page already had text and was left as it was." : "{n} pages already had text and were left as they were.", { n: result.skipped })}
          </StatusBar>
        ) : (
          <StatusBar>{tr("The pages keep their look. An invisible layer of text is added under them, so you can search, select and copy the words.")}</StatusBar>
        )}
      </div>
      {result && (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={<Download className="size-4" aria-hidden="true" />} onClick={() => downloadBlob(result.blob, result.name)}>{tr("Download again")}</Button>
          <Button variant="secondary" icon={<Download className="size-4" aria-hidden="true" />} onClick={() => downloadBlob(new Blob([result.text], { type: "text/plain;charset=utf-8" }), `${baseName(pdf.file.name)}.txt`)}>{tr("Download the text (.txt)")}</Button>
        </div>
      )}
    </div>
  );
}
