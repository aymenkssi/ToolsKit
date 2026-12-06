"use client";

import { clsx } from "clsx";
import { ArrowLeft, ArrowRight, Download, RotateCcw, RotateCw, Trash2, Undo2 } from "lucide-react";
import { useEffect, useState, type DragEvent } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Field, Input } from "@/components/ui/forms";
import { usePdfFile } from "@/components/pages/pdf-intake";
import { PdfSummary } from "@/components/pages/pdf-summary";
import { PageCanvas, usePdfView } from "./page-canvas";
import { parseRanges } from "@/lib/pages";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";
import type { WorkerError } from "@/lib/worker-client";

export type BoardMode = "organize" | "rotate" | "delete";
type Card = { index: number; rotate: number; removed: boolean };

const THUMB = 132;
const fresh = (n: number): Card[] => Array.from({ length: n }, (_, index) => ({ index, rotate: 0, removed: false }));

/** Pages as cards: turn, delete and reorder them, then save a new PDF. */
export function PageBoard({ slug, mode }: { slug: string; mode: BoardMode }) {
  const tr = useT();
  const toast = useToast();
  const { client, pdf, reading, error, setError, open, sample, reset } = usePdfFile(slug);
  const { view, failed } = usePdfView(pdf?.file ?? null);
  const [cards, setCards] = useState<Card[]>([]);
  const [ranges, setRanges] = useState("");
  const [dragging, setDragging] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; name: string; pages: number } | null>(null);
  const [announce, setAnnounce] = useState("");

  const [seen, setSeen] = useState<File | null>(null);
  if (pdf && pdf.file !== seen) {
    setSeen(pdf.file);
    setCards(fresh(pdf.pages));
    setRanges("");
    setResult(null);
  }

  useEffect(() => {
    publishOutput(slug, result ? { files: [new File([result.blob], result.name, { type: "application/pdf" })] } : null);
  }, [slug, result]);

  const change = (fn: (c: Card[]) => Card[], say?: string) => {
    setResult(null);
    setCards(fn);
    if (say) setAnnounce(say);
  };
  const turn = (pos: number, by: number) => change((c) => c.map((x, i) => (i === pos ? { ...x, rotate: (x.rotate + by + 360) % 360 } : x)), tr("Page {n} turned", { n: cards[pos].index + 1 }));
  const turnAll = (by: number) => change((c) => c.map((x) => ({ ...x, rotate: (x.rotate + by + 360) % 360 })), tr("All pages turned"));
  const toggle = (pos: number) => change((c) => c.map((x, i) => (i === pos ? { ...x, removed: !x.removed } : x)), cards[pos].removed ? tr("Page {n} kept", { n: cards[pos].index + 1 }) : tr("Page {n} will be deleted", { n: cards[pos].index + 1 }));
  const move = (from: number, to: number) => {
    if (to < 0 || to >= cards.length || from === to) return;
    change((c) => {
      const next = [...c];
      const [it] = next.splice(from, 1);
      next.splice(to, 0, it);
      return next;
    }, tr("Page {n} is now in position {pos}", { n: cards[from].index + 1, pos: to + 1 }));
  };

  const plan = mode === "delete" && ranges.trim() && pdf ? parseRanges(ranges, pdf.pages) : null;
  function markRanges() {
    if (!plan?.ok) return;
    const out = new Set(plan.groups.flat());
    change((c) => c.map((x) => ({ ...x, removed: out.has(x.index) })), tr(out.size === 1 ? "{n} page marked for deletion" : "{n} pages marked for deletion", { n: out.size }));
  }

  const kept = cards.filter((c) => !c.removed);
  const removed = cards.length - kept.length;
  const turned = kept.filter((c) => c.rotate).length;
  const reordered = kept.some((c, i) => i > 0 && c.index < kept[i - 1].index);
  const dirty = removed > 0 || turned > 0 || reordered;

  async function save() {
    if (!pdf || !kept.length) return;
    setBusy(true);
    setError(null);
    try {
      const bytes = await pdf.file.arrayBuffer();
      const r = await client.call<{ bytes: Uint8Array; pages: number }>("organize", { bytes, pages: kept.map((c) => ({ index: c.index, rotate: c.rotate })) }, { transfer: [bytes] });
      const suffix = mode === "rotate" ? "rotated" : mode === "delete" ? "trimmed" : "organized";
      const res = { blob: new Blob([r.bytes as BlobPart], { type: "application/pdf" }), name: `${baseName(pdf.file.name)}-${suffix}.pdf`, pages: r.pages };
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

  if (reading || (pdf && !view && !failed)) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-border px-6 py-16 text-sm text-secondary">
        <p>{tr("Reading the PDF…")}</p>
        <div className="w-48"><ProgressBar label={tr("Reading the PDF")} /></div>
      </div>
    );
  }

  if (!pdf || !view) {
    const title = mode === "rotate" ? tr("Drop a PDF to rotate") : mode === "delete" ? tr("Drop a PDF to delete pages from") : tr("Drop a PDF to organize");
    return (
      <div className="flex flex-col gap-3">
        <DropZone title={title} accept={[".pdf", "application/pdf"]} acceptLabel={tr("One PDF · up to 200 MB")} onFiles={(f) => void open(f[0])} onSample={() => void sample(6, tr("Sample handbook"))} sampleLabel={tr("Try a 6-page sample")} />
        {failed && <StatusBar tone="error">{tr("This file couldn't be read as a PDF. It may be damaged.")}</StatusBar>}
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const onDragStart = (pos: number) => (e: DragEvent) => {
    setDragging(pos);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(pos));
  };
  const onDrop = (pos: number) => (e: DragEvent) => {
    e.preventDefault();
    if (dragging !== null) move(dragging, pos);
    setDragging(null);
  };

  const hint =
    mode === "rotate" ? tr("Turn single pages with their buttons, or all of them at once.")
      : mode === "delete" ? tr("Press a page to mark it for deletion, or type the pages below.")
        : tr("Drag pages to reorder them, or use the arrows. Turn or delete pages with their buttons.");

  return (
    <div className="flex flex-col gap-5">
      <PdfSummary
        name={pdf.file.name}
        size={pdf.file.size}
        pages={pdf.pages}
        action={<Button size="sm" variant="ghost" disabled={busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setResult(null); setSeen(null); reset(); }}>{tr("Choose another PDF")}</Button>}
      />

      <div className="flex flex-wrap items-end gap-3">
        {mode !== "delete" && (
          <>
            <Button variant="secondary" icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => turnAll(-90)}>{tr("Turn all left")}</Button>
            <Button variant="secondary" icon={<RotateCw className="size-4" aria-hidden="true" />} onClick={() => turnAll(90)}>{tr("Turn all right")}</Button>
          </>
        )}
        {mode === "delete" && (
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-full sm:w-72">
              <Field label={tr("Pages to delete")} hint={tr("For example 2, 5-7. This PDF has {n} pages.", { n: pdf.pages })} error={plan && !plan.ok ? plan.message : undefined}>
                {({ id, describedBy, invalid }) => (
                  <Input id={id} value={ranges} placeholder={tr("e.g. 2, 5-7")} aria-describedby={describedBy} aria-invalid={invalid || undefined} onChange={(e) => setRanges(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") markRanges(); }} />
                )}
              </Field>
            </div>
            <Button variant="secondary" disabled={!plan?.ok} onClick={markRanges} className="mb-[22px]">{tr("Mark them")}</Button>
          </div>
        )}
        <Button variant="ghost" disabled={!dirty} icon={<Undo2 className="size-4" aria-hidden="true" />} onClick={() => change(() => fresh(pdf.pages), tr("Back to the original order"))}>{tr("Start over")}</Button>
      </div>

      <p className="text-sm text-secondary">{hint}</p>
      <span className="sr-only" aria-live="polite">{announce}</span>

      <ol className="grid gap-4 rounded-lg bg-surface-2 p-4" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${THUMB + 24}px, 1fr))` }}>
        {cards.map((c, pos) => {
          const size = view.sizes[c.index];
          const sideways = c.rotate % 180 !== 0;
          // The thumbnail is drawn upright, then turned: keep its box the size of the turned page.
          const fit = THUMB / Math.max(size.width, size.height);
          const w = size.width * fit;
          const h = size.height * fit;
          const boxW = sideways ? h : w;
          const boxH = sideways ? w : h;
          return (
            <li
              key={c.index}
              draggable={mode === "organize"}
              onDragStart={mode === "organize" ? onDragStart(pos) : undefined}
              onDragOver={mode === "organize" ? (e) => e.preventDefault() : undefined}
              onDrop={mode === "organize" ? onDrop(pos) : undefined}
              onDragEnd={() => setDragging(null)}
              className={clsx(
                "flex flex-col items-center gap-2 rounded-md border bg-surface p-2",
                c.removed ? "border-danger" : "border-border",
                dragging === pos && "opacity-40",
                mode === "organize" && "cursor-grab",
              )}
            >
              <button
                type="button"
                aria-pressed={mode === "delete" ? c.removed : undefined}
                aria-label={mode === "delete" ? (c.removed ? tr("Keep page {n}", { n: c.index + 1 }) : tr("Delete page {n}", { n: c.index + 1 })) : tr("Page {n}", { n: c.index + 1 })}
                onClick={mode === "delete" ? () => toggle(pos) : undefined}
                tabIndex={mode === "delete" ? 0 : -1}
                className={clsx("relative flex items-center justify-center focus-visible:outline-2 focus-visible:outline-focus", mode === "delete" ? "cursor-pointer" : "cursor-[inherit]")}
                style={{ width: THUMB, height: THUMB }}
              >
                <span className="flex items-center justify-center" style={{ width: boxW, height: boxH }}>
                  <span className="block shadow-card transition-transform" style={{ width: w, height: h, transform: `rotate(${c.rotate}deg)` }}>
                    <PageCanvas view={view} index={c.index} width={w} />
                  </span>
                </span>
                {c.removed && (
                  <span className="absolute inset-0 flex items-center justify-center rounded bg-danger-soft/80">
                    <Trash2 className="size-8 text-danger" aria-hidden="true" />
                  </span>
                )}
              </button>
              <p className="text-xs font-semibold tabular-nums">
                {tr("Page {n}", { n: c.index + 1 })}
                {c.rotate ? <span className="font-normal text-muted"> · {c.rotate}°</span> : null}
              </p>
              <div className="flex flex-wrap items-center justify-center">
                {mode === "organize" && (
                  <IconButton size="sm" aria-label={tr("Move page {n} earlier", { n: c.index + 1 })} disabled={pos === 0} onClick={() => move(pos, pos - 1)}>
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </IconButton>
                )}
                {mode !== "delete" && (
                  <>
                    <IconButton size="sm" aria-label={tr("Turn page {n} left", { n: c.index + 1 })} onClick={() => turn(pos, -90)}><RotateCcw className="size-4" aria-hidden="true" /></IconButton>
                    <IconButton size="sm" aria-label={tr("Turn page {n} right", { n: c.index + 1 })} onClick={() => turn(pos, 90)}><RotateCw className="size-4" aria-hidden="true" /></IconButton>
                  </>
                )}
                {mode === "organize" && (
                  <IconButton size="sm" aria-label={(c.removed ? tr("Keep page {n}", { n: c.index + 1 }) : tr("Delete page {n}", { n: c.index + 1 }))} aria-pressed={c.removed} onClick={() => toggle(pos)}>
                    {c.removed ? <Undo2 className="size-4" aria-hidden="true" /> : <Trash2 className="size-4" aria-hidden="true" />}
                  </IconButton>
                )}
                {mode === "organize" && (
                  <IconButton size="sm" aria-label={tr("Move page {n} later", { n: c.index + 1 })} disabled={pos === cards.length - 1} onClick={() => move(pos, pos + 1)}>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </IconButton>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <div aria-live="polite">
        {error ? (
          <StatusBar tone="error">{error}</StatusBar>
        ) : !kept.length ? (
          <StatusBar tone="error">{tr("Keep at least one page.")}</StatusBar>
        ) : result ? (
          <StatusBar tone="success">{tr("Done: {n} pages, {size}. Saved as {name}.", { n: result.pages, size: formatBytes(result.blob.size, tr.locale), name: result.name })}</StatusBar>
        ) : dirty ? (
          <StatusBar>{tr("The new PDF will have {n} pages.", { n: kept.length })}{removed ? " " + tr("{n} deleted.", { n: removed }) : ""}{turned ? " " + tr("{n} turned.", { n: turned }) : ""}</StatusBar>
        ) : (
          <StatusBar>{tr("No changes yet.")}</StatusBar>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" loading={busy} disabled={!dirty || !kept.length || busy} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => void save()}>
          {tr("Save and download")}
        </Button>
      </div>
    </div>
  );
}
