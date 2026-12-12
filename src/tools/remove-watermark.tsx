"use client";

import clsx from "clsx";
import { Brush, Download, Eraser, Eye, Plus, Redo2, RotateCcw, Square, Undo2, Wand2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Slider } from "@/components/ui/forms";
import { FORMAT_EXT, IMAGE_ACCEPT, IMAGE_LABEL, useObjectUrl } from "@/components/pages/image-intake";
import { AreaBoxes, newArea } from "@/components/pages/area-boxes";
import { useWidth } from "@/components/pdf/page-canvas";
import { areaPx, type Area } from "@/lib/areas";
import { dilate, workArea, type Bounds } from "@/lib/inpaint";
import { useIncoming } from "@/lib/incoming";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";
import { createWorkerClient, type WorkerError } from "@/lib/worker-client";

const MAX_BYTES = 50 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;
const MASK_SIDE = 2000; // the brush layer is kept at most this wide or tall
const GROW = 2; // marks are grown by this many pixels, to catch the soft edges of a logo

type Tool = "brush" | "box";
type Step = { area: Bounds; before: ImageData; after: ImageData };
type Photo = { file: File; type: string; width: number; height: number };

/** A made-up photo with a mark in the corner, to try the tool. Its colours are picture data. */
async function samplePhoto(): Promise<File> {
  const w = 1200, h = 800;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d")!;
  const sky = g.createLinearGradient(0, 0, 0, h * 0.6);
  sky.addColorStop(0, "#5b8fc9");
  sky.addColorStop(1, "#cfe3f2");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#f6d36b";
  g.beginPath(); g.arc(930, 170, 70, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#4f7a4a";
  g.beginPath(); g.moveTo(0, 520);
  for (let x = 0; x <= w; x += 20) g.lineTo(x, 500 - Math.sin(x / 140) * 60 - Math.sin(x / 47) * 12);
  g.lineTo(w, h); g.lineTo(0, h); g.fill();
  g.fillStyle = "#3b6138";
  g.fillRect(0, 640, w, h - 640);
  // Grass texture, so the fill has something to copy.
  for (let i = 0; i < 9000; i++) {
    const x = (i * 7919) % w, y = 560 + ((i * 104729) % (h - 560));
    g.fillStyle = i % 3 ? "#2f5a2d" : "#6c9a5a";
    g.fillRect(x, y, 2, 6);
  }
  g.font = "bold 64px sans-serif";
  g.fillStyle = "rgba(255,255,255,0.75)";
  g.fillText("© SAMPLE", 60, 740);
  const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), "image/jpeg", 0.92));
  return new File([blob], "sample-watermark.jpg", { type: "image/jpeg" });
}

export default function RemoveWatermark() {
  const tr = useT();
  const toast = useToast();
  const client = useMemo(() => createWorkerClient(() => new Worker(new URL("../workers/inpaint.worker.ts", import.meta.url), { type: "module" })), []);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>("brush");
  const [brush, setBrush] = useState(36);
  const [areas, setAreas] = useState<Area[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [painted, setPainted] = useState<Bounds | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [steps, setSteps] = useState<{ done: Step[]; undone: Step[] }>({ done: [], undone: [] });
  const [peek, setPeek] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null);
  const work = useRef<HTMLCanvasElement>(null);
  const maskEl = useRef<HTMLCanvasElement>(null);
  const stroke = useRef<{ x: number; y: number } | null>(null);
  const pending = useRef<ImageBitmap | null>(null);
  const [boxRef, boxWidth] = useWidth<HTMLDivElement>();
  const originalUrl = useObjectUrl(photo?.file ?? null);

  useEffect(() => () => client.cancel(), [client]);
  useEffect(() => {
    publishOutput("remove-watermark", result ? { files: [new File([result.blob], result.name, { type: result.blob.type })] } : null);
  }, [result]);

  async function open(file: File) {
    setError(null);
    if (file.size > MAX_BYTES) {
      setError(tr("This image is {size}. The limit is {max}.", { size: formatBytes(file.size, tr.locale), max: formatBytes(MAX_BYTES, tr.locale) }));
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      if (bitmap.width * bitmap.height > MAX_PIXELS) {
        bitmap.close();
        setError(tr("This image is too large to edit in the browser. Make it smaller than 40 megapixels first."));
        return;
      }
      setPhoto({ file, type: file.type, width: bitmap.width, height: bitmap.height });
      setAreas([]);
      setPainted(null);
      setSteps({ done: [], undone: [] });
      setResult(null);
      pending.current = bitmap;
    } catch {
      setError(tr("This file couldn't be read. It may be damaged, or in a format your browser can't open."));
    }
  }

  // The canvases mount with the photo: draw it once they are there.
  useEffect(() => {
    const bitmap = pending.current, c = work.current, m = maskEl.current;
    if (!photo || !bitmap || !c || !m) return;
    pending.current = null;
    c.width = bitmap.width;
    c.height = bitmap.height;
    c.getContext("2d", { willReadFrequently: true })!.drawImage(bitmap, 0, 0);
    bitmap.close();
    const k = Math.min(1, MASK_SIDE / Math.max(c.width, c.height));
    m.width = Math.max(1, Math.round(c.width * k));
    m.height = Math.max(1, Math.round(c.height * k));
  }, [photo]);

  useIncoming("remove-watermark", ({ files }) => { if (files[0]) void open(files[0]); });

  const clearMarks = useCallback(() => {
    const m = maskEl.current;
    m?.getContext("2d")!.clearRect(0, 0, m.width, m.height);
    setPainted(null);
    setAreas([]);
    setSelected(null);
  }, []);

  // ---------- Brush ----------

  function paintTo(e: PointerEvent<HTMLCanvasElement>) {
    const m = maskEl.current!;
    const r = m.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * m.width;
    const y = ((e.clientY - r.top) / r.height) * m.height;
    const size = (brush * m.width) / r.width;
    const g = m.getContext("2d")!;
    g.strokeStyle = g.fillStyle = "#ff0000";
    g.lineCap = g.lineJoin = "round";
    g.lineWidth = size;
    const from = stroke.current ?? { x, y };
    g.beginPath();
    g.moveTo(from.x, from.y);
    g.lineTo(x, y);
    g.stroke();
    g.beginPath();
    g.arc(x, y, size / 2, 0, Math.PI * 2);
    g.fill();
    stroke.current = { x, y };
    // Remember the painted rectangle, in photo pixels.
    const k = photo!.width / m.width;
    const pad = size / 2 + 2;
    const b = { x0: Math.max(0, Math.floor((Math.min(x, from.x) - pad) * k)), y0: Math.max(0, Math.floor((Math.min(y, from.y) - pad) * k)), x1: Math.min(photo!.width, Math.ceil((Math.max(x, from.x) + pad) * k)), y1: Math.min(photo!.height, Math.ceil((Math.max(y, from.y) + pad) * k)) };
    setPainted((p) => (p ? { x0: Math.min(p.x0, b.x0), y0: Math.min(p.y0, b.y0), x1: Math.max(p.x1, b.x1), y1: Math.max(p.y1, b.y1) } : b));
    setResult(null);
  }

  // ---------- Removing ----------

  const marked = areas.length > 0 || painted !== null;

  async function remove() {
    const c = work.current, m = maskEl.current;
    if (!c || !m || !photo || !marked) return;
    setBusy(true);
    setError(null);
    setProgress(0);
    try {
      const W = photo.width, H = photo.height;
      // Everything marked, as one rectangle in photo pixels.
      let b: Bounds | null = painted;
      for (const a of areas) {
        const p = areaPx(a, W, H);
        b = b ? { x0: Math.min(b.x0, p.x0), y0: Math.min(b.y0, p.y0), x1: Math.max(b.x1, p.x1), y1: Math.max(b.y1, p.y1) } : p;
      }
      if (!b) return;
      const area = workArea(b, W, H);
      const aw = area.x1 - area.x0, ah = area.y1 - area.y0;
      // The marks for that part, at full size: boxes, then the brush layer scaled up.
      const t = document.createElement("canvas");
      t.width = aw; t.height = ah;
      const tg = t.getContext("2d", { willReadFrequently: true })!;
      tg.fillStyle = "#ff0000";
      for (const a of areas) {
        const p = areaPx(a, W, H);
        tg.fillRect(p.x0 - area.x0, p.y0 - area.y0, p.x1 - p.x0, p.y1 - p.y0);
      }
      const k = m.width / W;
      tg.drawImage(m, area.x0 * k, area.y0 * k, aw * k, ah * k, 0, 0, aw, ah);
      const alpha = tg.getImageData(0, 0, aw, ah).data;
      const raw = new Uint8Array(aw * ah);
      for (let i = 0; i < raw.length; i++) raw[i] = alpha[i * 4 + 3] > 40 ? 1 : 0;
      const mask = dilate(raw, aw, ah, GROW);

      const g = c.getContext("2d", { willReadFrequently: true })!;
      const before = g.getImageData(area.x0, area.y0, aw, ah);
      const copy = new Uint8ClampedArray(before.data);
      const out = await client.call<{ data: Uint8ClampedArray }>("fill", { data: copy, width: aw, height: ah, mask }, { transfer: [copy.buffer, mask.buffer], onProgress: setProgress });
      const after = new ImageData(new Uint8ClampedArray(out.data), aw, ah);
      g.putImageData(after, area.x0, area.y0);
      setSteps((s) => ({ done: [...s.done, { area, before, after }].slice(-20), undone: [] }));
      clearMarks();
      setResult(null);
    } catch (e) {
      const err = e as WorkerError;
      if (err.code !== "cancelled") setError(err.message || tr("The area couldn't be filled. Try again."));
    } finally {
      setBusy(false);
    }
  }

  function undo() {
    const s = steps.done[steps.done.length - 1];
    if (!s) return;
    work.current!.getContext("2d")!.putImageData(s.before, s.area.x0, s.area.y0);
    setSteps({ done: steps.done.slice(0, -1), undone: [s, ...steps.undone] });
    setResult(null);
  }
  function redo() {
    const s = steps.undone[0];
    if (!s) return;
    work.current!.getContext("2d")!.putImageData(s.after, s.area.x0, s.area.y0);
    setSteps({ done: [...steps.done, s], undone: steps.undone.slice(1) });
    setResult(null);
  }

  async function save() {
    const c = work.current;
    if (!c || !photo) return;
    const type = ["image/jpeg", "image/png", "image/webp"].includes(photo.type) ? photo.type : "image/png";
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, type, 0.92));
    if (!blob) { setError(tr("The image couldn't be saved. Try again.")); return; }
    const name = `${baseName(photo.file.name)}-clean.${FORMAT_EXT[blob.type] ?? "png"}`;
    setResult({ blob, name });
    downloadBlob(blob, name);
    toast(tr("Image downloaded"));
  }

  if (!photo) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone
          title={tr("Drop a photo to remove a watermark, a date or a logo")}
          accept={IMAGE_ACCEPT}
          acceptLabel={`${IMAGE_LABEL} · ${tr("up to 50 MB")}`}
          onFiles={(f) => void open(f[0])}
          onSample={() => void samplePhoto().then(open)}
          sampleLabel={tr("Try a sample photo")}
        />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const W = photo.width, H = photo.height;
  const shownW = Math.max(1, Math.min(boxWidth ? boxWidth - 24 : 1, W, (600 * W) / H));
  const shownH = (shownW * H) / W;

  return (
    <div className="flex flex-col gap-4" onKeyDown={(e) => {
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      else if (mod && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) { e.preventDefault(); redo(); }
    }}>
      <div role="toolbar" aria-label={tr("Marking tools")} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface p-2">
        <div className="flex rounded-md border border-border-input p-0.5" role="radiogroup" aria-label={tr("How to mark")}>
          {([["brush", tr("Brush"), Brush], ["box", tr("Boxes"), Square]] as const).map(([v, label, Icon]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={tool === v}
              onClick={() => setTool(v)}
              className={clsx("flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-focus", tool === v ? "bg-accent text-on-accent" : "text-secondary hover:bg-surface-2")}
            >
              <Icon className="size-4" aria-hidden="true" />{label}
            </button>
          ))}
        </div>
        {tool === "brush" ? (
          <div className="w-44"><Slider label={tr("Brush size")} min={6} max={120} value={brush} format={(v) => `${v} px`} onChange={(e) => setBrush(Number(e.target.value))} /></div>
        ) : (
          <Button size="sm" variant="secondary" icon={<Plus className="size-4" aria-hidden="true" />} onClick={() => { const a = newArea(); setAreas([...areas, a]); setSelected(a.id); setResult(null); }}>{tr("Add a box")}</Button>
        )}
        <Button size="sm" variant="ghost" disabled={!marked || busy} icon={<Eraser className="size-4" aria-hidden="true" />} onClick={clearMarks}>{tr("Clear the marks")}</Button>
        <span className="ml-auto flex items-center gap-1">
          <IconButton size="sm" aria-label={tr("Undo")} title={tr("Undo") + " (Ctrl+Z)"} disabled={busy || !steps.done.length} onClick={undo}><Undo2 className="size-4" aria-hidden="true" /></IconButton>
          <IconButton size="sm" aria-label={tr("Redo")} title={tr("Redo") + " (Ctrl+Y)"} disabled={busy || !steps.undone.length} onClick={redo}><Redo2 className="size-4" aria-hidden="true" /></IconButton>
        </span>
      </div>

      <div ref={boxRef} className="flex justify-center rounded-lg bg-surface-2 p-3">
        <div className="relative" style={{ width: shownW, height: shownH }}>
          <canvas ref={work} role="img" aria-label={tr("Your photo, {w} × {h} pixels", { w: W, h: H })} className="absolute inset-0 size-full" />
          <canvas
            ref={maskEl}
            aria-hidden="true"
            className={clsx("absolute inset-0 size-full touch-none opacity-50", tool === "brush" && !busy ? "cursor-crosshair" : "pointer-events-none")}
            onPointerDown={(e) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); stroke.current = null; paintTo(e); }}
            onPointerMove={(e) => { if (stroke.current) paintTo(e); }}
            onPointerUp={() => { stroke.current = null; }}
            onPointerCancel={() => { stroke.current = null; }}
          />
          <AreaBoxes
            areas={areas}
            onChange={(a) => { setAreas(a); setResult(null); }}
            selected={selected}
            onSelect={setSelected}
            disabled={tool !== "box" || busy}
            label={tr("Boxes over the photo")}
          />
          {peek && originalUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- the user's own original, for comparison
            <img src={originalUrl} alt={tr("The original photo")} className="pointer-events-none absolute inset-0 size-full" />
          )}
        </div>
      </div>
      <p className="text-sm text-secondary">
        {tool === "brush"
          ? tr("Paint over the watermark, with a little margin. Then press Remove.")
          : tr("Drag on the photo to draw a box around the watermark, or add one and move it with the arrow keys. Then press Remove.")}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" loading={busy} disabled={!marked || busy} icon={<Wand2 className="size-4" aria-hidden="true" />} onClick={() => void remove()}>{tr("Remove the marked area")}</Button>
        <Button
          variant="secondary"
          disabled={!steps.done.length || busy}
          icon={<Eye className="size-4" aria-hidden="true" />}
          aria-pressed={peek}
          onPointerDown={() => setPeek(true)}
          onPointerUp={() => setPeek(false)}
          onPointerLeave={() => setPeek(false)}
          onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") setPeek(true); }}
          onKeyUp={() => setPeek(false)}
        >
          {tr("Hold to see the original")}
        </Button>
      </div>
      {busy && <ProgressBar value={progress || undefined} label={tr("Filling the area")} />}

      <div aria-live="polite">
        {error ? <StatusBar tone="error">{error}</StatusBar>
          : result ? <StatusBar tone="success">{tr("Done: {size}. Saved as {name}.", { size: formatBytes(result.blob.size, tr.locale), name: result.name })}</StatusBar>
            : steps.done.length ? <StatusBar>{tr("Areas removed: {n}. Mark more, or download the photo.", { n: steps.done.length })}</StatusBar>
              : null}
      </div>
      <p className="text-xs text-muted">{tr("Only remove marks from photos you own or have permission to edit: a watermark often protects someone's work.")}</p>

      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        <Button variant="primary" disabled={busy || !steps.done.length} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => void save()}>{tr("Download the photo")}</Button>
        <Button variant="ghost" disabled={busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { client.cancel(); setPhoto(null); setResult(null); setError(null); }}>{tr("Choose another image")}</Button>
      </div>
    </div>
  );
}
