"use client";

import { Download, RotateCcw, Square } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, FileRow, formatBytes } from "@/components/ui/files";
import { useIncoming } from "@/lib/incoming";
import { publishOutput } from "@/lib/outbox";
import { downloadBlob } from "@/lib/output";
import { createWorkerClient, type WorkerError } from "@/lib/worker-client";
import { useT } from "@/lib/i18n/client";

const MAX_TOTAL = 500 * 1024 * 1024;

type Item = { id: string; file: File; pages?: number; status: "ready" | "error"; error?: string };

export default function MergePdf() {
  const tr = useT();
  const toast = useToast();
  const client = useMemo(() => createWorkerClient(() => new Worker(new URL("../workers/pdf.worker.ts", import.meta.url), { type: "module" })), []);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | undefined>(undefined);
  const [result, setResult] = useState<{ blob: Blob; pages: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load the worker up front so the tool keeps working if the connection drops.
  useEffect(() => {
    client.warm();
    return () => client.cancel();
  }, [client]);

  async function add(files: File[]) {
    setResult(null);
    setError(null);
    const fresh: Item[] = files.map((file) => ({ id: crypto.randomUUID(), file, status: "ready" }));
    setItems((prev) => [...prev, ...fresh]);
    for (const it of fresh) {
      try {
        const buf = await it.file.arrayBuffer();
        const { pages } = await client.call<{ pages: number }>("inspect", buf, { transfer: [buf] });
        setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, pages } : x)));
      } catch (e) {
        const err = e as WorkerError;
        setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, status: "error", error: err.message } : x)));
      }
    }
  }

  // Files handed over from the home page or another tool.
  useIncoming("merge-pdf", ({ files }) => {
    const pdfs = files.filter((f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"));
    if (pdfs.length) void add(pdfs);
  });

  // Offer the merged file to the "Next" row.
  useEffect(() => {
    publishOutput("merge-pdf", result ? { files: [new File([result.blob], "merged.pdf", { type: "application/pdf" })] } : null);
  }, [result]);

  async function loadSamples() {
    const make = (pages: number, title: string) =>
      client.call<Uint8Array>("sample", { pages, title }).then((b) => new File([b as BlobPart], `${title.toLowerCase().replace(/\s+/g, "-")}.pdf`, { type: "application/pdf" }));
    const files = await Promise.all([make(2, tr("Sample A")), make(3, tr("Sample B"))]);
    void add(files);
  }

  function move(i: number, dir: -1 | 1) {
    setResult(null);
    setItems((prev) => {
      const next = [...prev];
      [next[i], next[i + dir]] = [next[i + dir], next[i]];
      return next;
    });
  }

  const good = items.filter((i) => i.status === "ready");
  const total = items.reduce((n, i) => n + i.file.size, 0);
  const tooBig = total > MAX_TOTAL;
  const canMerge = good.length >= 2 && !busy && !tooBig && good.length === items.length;

  async function merge() {
    setBusy(true);
    setError(null);
    setProgress(0);
    try {
      const bufs = await Promise.all(good.map((i) => i.file.arrayBuffer()));
      const r = await client.call<{ bytes: Uint8Array; pages: number }>("merge", bufs, { transfer: bufs, onProgress: setProgress });
      const blob = new Blob([r.bytes as BlobPart], { type: "application/pdf" });
      setResult({ blob, pages: r.pages });
      downloadBlob(blob, "merged.pdf");
      toast(tr("Merged PDF downloaded"));
    } catch (e) {
      const err = e as WorkerError;
      if (err.code !== "cancelled") setError(err.message);
    } finally {
      setBusy(false);
      setProgress(undefined);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <DropZone
        title={items.length ? tr("Add more PDFs") : tr("Drop two or more PDFs to merge")}
        accept={[".pdf", "application/pdf"]}
        acceptLabel={tr("PDF only · order is up to you")}
        multiple
        onFiles={add}
        onSample={items.length ? undefined : loadSamples}
        sampleLabel={tr("Try two sample PDFs")}
        disabled={busy}
      />

      {items.length > 0 && (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg">{tr("Files, in merge order")}</h2>
            <p className="text-sm text-muted">
              {tr(items.length > 1 ? "{n} files" : "{n} file", { n: items.length })} · {formatBytes(total, tr.locale)}
              {good.length > 0 && ` · ${tr("{n} pages", { n: good.reduce((n, i) => n + (i.pages ?? 0), 0) })}`}
            </p>
          </div>
          <ol className="flex flex-col gap-2" aria-label={tr("Files to merge")}>
            {items.map((it, i) => (
              <FileRow
                key={it.id}
                name={it.file.name}
                size={it.file.size}
                meta={it.pages !== undefined ? tr(it.pages === 1 ? "{n} page" : "{n} pages", { n: it.pages }) : it.status === "ready" ? tr("Reading…") : undefined}
                status={it.status === "error" ? "error" : result ? "done" : "ready"}
                error={it.error}
                index={i}
                total={items.length}
                onMove={busy ? undefined : (d) => move(i, d)}
                onRemove={busy ? undefined : () => { setResult(null); setItems((p) => p.filter((x) => x.id !== it.id)); }}
              />
            ))}
          </ol>
        </>
      )}

      {busy && <ProgressBar value={progress} label={tr("Merging")} />}
      {tooBig && <StatusBar tone="error">{tr("These files add up to {size}. The limit is {max} so your browser doesn't run out of memory.", { size: formatBytes(total, tr.locale), max: formatBytes(MAX_TOTAL, tr.locale) })}</StatusBar>}
      {items.some((i) => i.status === "error") && <StatusBar tone="error">{tr("Remove the files marked in red to continue.")}</StatusBar>}
      {items.length === 1 && !items[0].error && <StatusBar>{tr("Add at least one more PDF to merge.")}</StatusBar>}
      {error && <StatusBar tone="error">{error}</StatusBar>}
      {result && (
        <StatusBar tone="success">
          {tr("Done: {n} pages, {size}. The file is in your downloads.", { n: result.pages, size: formatBytes(result.blob.size, tr.locale) })}</StatusBar>
      )}

      {items.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {busy ? (
            <Button variant="secondary" icon={<Square className="size-4" aria-hidden="true" />} onClick={() => client.cancel()}>
              {tr("Stop")}</Button>
          ) : result ? (
            <Button variant="primary" icon={<Download className="size-4" aria-hidden="true" />} onClick={() => downloadBlob(result.blob, "merged.pdf")}>
              {tr("Download again")}</Button>
          ) : (
            <Button variant="primary" disabled={!canMerge} onClick={merge} icon={<Download className="size-4" aria-hidden="true" />}>
              {tr("Merge and download")}</Button>
          )}
          <Button
            variant="ghost"
            disabled={busy}
            icon={<RotateCcw className="size-4" aria-hidden="true" />}
            onClick={() => {
              setItems([]);
              setResult(null);
              setError(null);
            }}
          >
            {tr("Start over")}</Button>
        </div>
      )}
    </div>
  );
}
