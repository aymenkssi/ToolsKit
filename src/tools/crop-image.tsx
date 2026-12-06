"use client";

import { Download, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Field, Input, Select } from "@/components/ui/forms";
import { FORMAT_EXT, FORMAT_NAME, IMAGE_ACCEPT, IMAGE_LABEL, useImageFile, useObjectUrl } from "@/components/pages/image-intake";
import { useWidth } from "@/components/pdf/page-canvas";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { msg } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";
import type { WorkerError } from "@/lib/worker-client";

type Rect = { x: number; y: number; w: number; h: number };
type Handle = "move" | "nw" | "ne" | "sw" | "se";

const RATIOS: { value: string; label: string; r: number | null }[] = [
  { value: "free", label: msg("Free"), r: null },
  { value: "1:1", label: msg("Square (1:1)"), r: 1 },
  { value: "4:3", label: "4:3", r: 4 / 3 },
  { value: "3:2", label: "3:2", r: 3 / 2 },
  { value: "16:9", label: "16:9", r: 16 / 9 },
  { value: "3:4", label: "3:4", r: 3 / 4 },
  { value: "9:16", label: msg("9:16 (story)"), r: 9 / 16 },
];
const MIN = 8;

/** The largest rectangle of a given ratio that fits in the image, centred. */
function centred(W: number, H: number, r: number | null): Rect {
  if (!r) {
    const w = Math.round(W * 0.8), h = Math.round(H * 0.8);
    return { x: Math.round((W - w) / 2), y: Math.round((H - h) / 2), w, h };
  }
  let w = W, h = Math.round(W / r);
  if (h > H) { h = H; w = Math.round(H * r); }
  return { x: Math.round((W - w) / 2), y: Math.round((H - h) / 2), w, h };
}

function clamp(rc: Rect, W: number, H: number): Rect {
  const w = Math.max(1, Math.min(W, Math.round(rc.w)));
  const h = Math.max(1, Math.min(H, Math.round(rc.h)));
  return { x: Math.max(0, Math.min(W - w, Math.round(rc.x))), y: Math.max(0, Math.min(H - h, Math.round(rc.y))), w, h };
}

export default function CropImage() {
  const tr = useT();
  const toast = useToast();
  const { client, image, formats, error, setError, open, sample, reset } = useImageFile("crop-image");
  const url = useObjectUrl(image?.file ?? null);
  const [boxRef, boxWidth] = useWidth<HTMLDivElement>();
  const [ratio, setRatio] = useState("free");
  const [rect, setRect] = useState<Rect>({ x: 0, y: 0, w: 1, h: 1 });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null);
  const drag = useRef<{ handle: Handle; x0: number; y0: number; start: Rect } | null>(null);

  const [seen, setSeen] = useState<File | null>(null);
  if (image && image.file !== seen) {
    setSeen(image.file);
    setRatio("free");
    setRect(centred(image.width, image.height, null));
    setResult(null);
  }

  useEffect(() => {
    publishOutput("crop-image", result ? { files: [new File([result.blob], result.name, { type: result.blob.type })] } : null);
  }, [result]);

  if (!image) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone title={tr("Drop an image to crop")} accept={IMAGE_ACCEPT} acceptLabel={`${IMAGE_LABEL} · ${tr("up to 50 MB")}`} onFiles={(f) => void open(f[0])} onSample={() => void sample()} sampleLabel={tr("Try a sample image")} />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const W = image.width;
  const H = image.height;
  const r = RATIOS.find((x) => x.value === ratio)?.r ?? null;
  const type = formats.includes(image.type) ? image.type : "image/png";
  // Shown no wider than the column, no taller than about two thirds of a laptop screen.
  const shownW = Math.max(1, Math.min(boxWidth || 1, W, (560 * W) / H));
  const s = shownW / W;
  const commit = (next: Rect) => { setRect(clamp(next, W, H)); setResult(null); };

  function onDown(e: PointerEvent<HTMLElement>, handle: Handle) {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget.closest("[data-crop]") as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { handle, x0: e.clientX, y0: e.clientY, start: rect };
  }

  function onMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.x0) / s;
    const dy = (e.clientY - d.y0) / s;
    const st = d.start;
    if (d.handle === "move") return commit({ ...st, x: st.x + dx, y: st.y + dy });
    // The corner opposite the one being dragged stays put.
    const left = d.handle === "nw" || d.handle === "sw";
    const top = d.handle === "nw" || d.handle === "ne";
    const ax = left ? st.x + st.w : st.x;
    const ay = top ? st.y + st.h : st.y;
    let w = Math.max(MIN, left ? st.w - dx : st.w + dx);
    let h = Math.max(MIN, top ? st.h - dy : st.h + dy);
    w = Math.min(w, left ? ax : W - ax);
    h = Math.min(h, top ? ay : H - ay);
    if (r) {
      if (w / h > r) w = h * r;
      else h = w / r;
    }
    commit({ x: left ? ax - w : ax, y: top ? ay - h : ay, w, h });
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.shiftKey ? 10 : 1;
    const m: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (!m[e.key]) return;
    e.preventDefault();
    commit({ ...rect, x: rect.x + m[e.key][0], y: rect.y + m[e.key][1] });
  }

  function setField(k: keyof Rect, v: string) {
    const n = Number(v.replace(/\D/g, "").slice(0, 5));
    const next = { ...rect, [k]: n };
    if (r && k === "w") next.h = n / r;
    if (r && k === "h") next.w = n * r;
    commit(next);
  }

  async function save() {
    if (!image) return;
    setBusy(true);
    setError(null);
    try {
      const out = await client.call<{ blob: Blob }>("transform", { file: image.file, type, quality: 92, crop: rect });
      const name = `${baseName(image.file.name)}-${rect.w}x${rect.h}.${FORMAT_EXT[type]}`;
      setResult({ blob: out.blob, name });
      downloadBlob(out.blob, name);
      toast(tr("Image downloaded"));
    } catch (e) {
      setError((e as WorkerError).message);
    } finally {
      setBusy(false);
    }
  }

  const handles: Handle[] = ["nw", "ne", "sw", "se"];
  const pos: Record<Exclude<Handle, "move">, string> = { nw: "-left-2 -top-2 cursor-nwse-resize", ne: "-right-2 -top-2 cursor-nesw-resize", sw: "-left-2 -bottom-2 cursor-nesw-resize", se: "-right-2 -bottom-2 cursor-nwse-resize" };

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="col-span-2 sm:col-span-1">
          <Field label={tr("Shape")}>
            {({ id }) => (
              <Select id={id} value={ratio} onChange={(e) => { setRatio(e.target.value); commit(centred(W, H, RATIOS.find((x) => x.value === e.target.value)?.r ?? null)); }}>
                {RATIOS.map((x) => <option key={x.value} value={x.value}>{tr(x.label)}</option>)}
              </Select>
            )}
          </Field>
        </div>
        {(["x", "y", "w", "h"] as const).map((k) => (
          <Field key={k} label={{ x: tr("Left (px)"), y: tr("Top (px)"), w: tr("Width (px)"), h: tr("Height (px)") }[k]}>
            {({ id }) => <Input id={id} inputMode="numeric" value={rect[k]} onChange={(e) => setField(k, e.target.value)} />}
          </Field>
        ))}
      </div>

      <div ref={boxRef} className="flex justify-center rounded-lg bg-surface-2 p-3">
        {url && boxWidth > 0 && (
          <div data-crop className="relative touch-none select-none" style={{ width: shownW, height: H * s }} onPointerMove={onMove} onPointerUp={() => { drag.current = null; }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the user's own file */}
            <img src={url} alt={tr("Original: {name}", { name: image.file.name })} draggable={false} className="block size-full" />
            {/* The parts that will be cut away, dimmed. */}
            <div aria-hidden="true" className="absolute inset-x-0 top-0 bg-text/50" style={{ height: rect.y * s }} />
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 bg-text/50" style={{ height: (H - rect.y - rect.h) * s }} />
            <div aria-hidden="true" className="absolute left-0 bg-text/50" style={{ top: rect.y * s, height: rect.h * s, width: rect.x * s }} />
            <div aria-hidden="true" className="absolute right-0 bg-text/50" style={{ top: rect.y * s, height: rect.h * s, width: (W - rect.x - rect.w) * s }} />
            <div
              role="group"
              tabIndex={0}
              aria-label={tr("Crop area, {w} × {h} pixels. Arrow keys move it.", { w: rect.w, h: rect.h })}
              className="absolute cursor-move border-2 border-paper outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus"
              style={{ left: rect.x * s, top: rect.y * s, width: rect.w * s, height: rect.h * s }}
              onPointerDown={(e) => onDown(e, "move")}
              onKeyDown={onKey}
            >
              {handles.map((h) => (
                <span key={h} aria-hidden="true" onPointerDown={(e) => onDown(e, h)} className={`absolute size-4 rounded-sm border-2 border-accent bg-paper ${pos[h as Exclude<Handle, "move">]}`} />
              ))}
            </div>
          </div>
        )}
      </div>

      <div aria-live="polite">
        {error ? <StatusBar tone="error">{error}</StatusBar>
          : result ? <StatusBar tone="success">{tr("Done: {size}. Saved as {name}.", { size: formatBytes(result.blob.size, tr.locale), name: result.name })}</StatusBar>
            : <StatusBar>{tr("The new image will be {w} × {h} pixels, from {W} × {H}.", { w: rect.w, h: rect.h, W, H })}</StatusBar>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" loading={busy} disabled={busy} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => void save()}>{tr("Crop and download {name}", { name: FORMAT_NAME[type] })}</Button>
        <Button variant="ghost" disabled={busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setResult(null); reset(); }}>{tr("Choose another image")}</Button>
      </div>
    </div>
  );
}
