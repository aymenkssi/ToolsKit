"use client";

import clsx from "clsx";
import { Brush, Download, Eraser, Eye, MousePointerClick, Plus, Redo2, RotateCcw, ScanSearch, Square, Trash2, Undo2, Wand2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Field, Select, Slider } from "@/components/ui/forms";
import { FORMAT_EXT, IMAGE_ACCEPT, IMAGE_LABEL, useObjectUrl } from "@/components/pages/image-intake";
import { AreaBoxes, newArea } from "@/components/pages/area-boxes";
import { useWidth } from "@/components/pdf/page-canvas";
import { areaPx, type Area } from "@/lib/areas";
import { readMeta, writeJpegMeta, writePngIcc, type ImageMeta } from "@/lib/image-meta";
import { dilate, workArea, type Bounds } from "@/lib/inpaint";
import { pickMarks, trustedChars, type Found } from "@/lib/watermark-detect";
import { createLineReader } from "@/lib/ocr";
import { useIncoming } from "@/lib/incoming";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";
import { createWorkerClient, type WorkerError } from "@/lib/worker-client";

const MAX_BYTES = 50 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;
const MASK_SIDE = 4096; // the marks layer is full size up to this many pixels wide or tall
const GROW = 2; // marks are grown by this many pixels, to catch the soft edges of a logo
const DETECT_SIDE = 1200; // marks are looked for on a copy this wide or tall
const TILT_SIDE = 640; // the slant of repeated marks is measured on a copy this wide or tall
const TURN_SIDE = 3000; // a straightened copy of the photo is at most this wide or tall
const MANY = 30; // marks repeated across the photo: how many are kept

/** A straightened copy of the photo: turned by `rad`, scaled by `q`, `w` by `h` pixels. */
type Turn = { rad: number; q: number; w: number; h: number };
const JPEG_QUALITY = 0.98;
// A place counts as a mark when this many letters or digits are read with confidence in one of its
// two pictures, or SURE_BOTH in each. Measured on real photos: detail rarely reads like this.
const SURE_ONE = 5;
const SURE_BOTH = 3;

type Tool = "brush" | "eraser" | "wand" | "box";
type Patch = { area: Bounds; before: ImageData; after: ImageData };
type Step = Patch[];
type Photo = { file: File; type: string; width: number; height: number; meta: ImageMeta };
type Output = "same" | "png";

const union = (a: Bounds, b: Bounds): Bounds => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });

/** Marked rectangles that are close together become one piece of work; others stay apart. */
function groups(rects: Bounds[], gap: number): Bounds[] {
  const out = rects.map((r) => ({ ...r }));
  for (let merged = true; merged;) {
    merged = false;
    for (let i = 0; i < out.length && !merged; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i], b = out[j];
        if (a.x0 - gap < b.x1 && b.x0 - gap < a.x1 && a.y0 - gap < b.y1 && b.y0 - gap < a.y1) {
          out[i] = union(a, b);
          out.splice(j, 1);
          merged = true;
          break;
        }
      }
    }
  }
  return out;
}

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
  const [tolerance, setTolerance] = useState(40);
  const [areas, setAreas] = useState<Area[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [marks, setMarks] = useState<Bounds[]>([]); // rectangles painted on the marks layer, in photo pixels
  const [busy, setBusy] = useState<null | "detect" | "fill">(null);
  const [progress, setProgress] = useState(0);
  const [found, setFound] = useState<number | null>(null);
  const [steps, setSteps] = useState<{ done: Step[]; undone: Step[] }>({ done: [], undone: [] });
  const [peek, setPeek] = useState(false);
  const [output, setOutput] = useState<Output>("same");
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null);
  const work = useRef<HTMLCanvasElement>(null);
  const maskEl = useRef<HTMLCanvasElement>(null);
  const stroke = useRef<{ x: number; y: number } | null>(null);
  const pending = useRef<ImageBitmap | null>(null);
  const readerRef = useRef<Awaited<ReturnType<typeof createLineReader>> | null>(null);
  const [boxRef, boxWidth] = useWidth<HTMLDivElement>();
  const originalUrl = useObjectUrl(photo?.file ?? null);

  useEffect(() => () => { client.cancel(); void readerRef.current?.stop(); readerRef.current = null; }, [client]);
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
      const bytes = new Uint8Array(await file.arrayBuffer());
      const carries = file.type === "image/jpeg" || file.type === "image/png" || /\.(jpe?g|png)$/i.test(file.name);
      const meta = carries ? await readMeta(bytes) : { icc: null, exif: null };
      // With the colour profile kept for the saved file, the pixels are taken as they are,
      // without converting them: untouched areas then come out exactly as they went in.
      const bitmap = await createImageBitmap(file, meta.icc ? { colorSpaceConversion: "none" } : {});
      if (bitmap.width * bitmap.height > MAX_PIXELS) {
        bitmap.close();
        setError(tr("This image is too large to edit in the browser. Make it smaller than 40 megapixels first."));
        return;
      }
      pending.current = bitmap;
      setPhoto({ file, type: file.type, width: bitmap.width, height: bitmap.height, meta });
      setAreas([]);
      setMarks([]);
      setFound(null);
      setSteps({ done: [], undone: [] });
      setResult(null);
      setOutput("same");
    } catch {
      setError(tr("This file couldn't be read. It may be damaged, or in a format your browser can't open."));
    }
  }

  // The canvases mount with the photo: draw it once they are there, then look for marks.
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
    void detect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per photo
  }, [photo]);

  useIncoming("remove-watermark", ({ files }) => { if (files[0]) void open(files[0]); });

  function clearMarks() {
    const m = maskEl.current;
    m?.getContext("2d")!.clearRect(0, 0, m.width, m.height);
    setMarks([]);
    setAreas([]);
    setSelected(null);
  }

  /**
   * Puts a mask (1 where marked) of a part of the photo onto the marks layer. With `turn`, the
   * part comes from a straightened copy of the photo, and is turned back as it is drawn.
   */
  function paintMask(mask: Uint8Array, at: Bounds, turn?: Turn) {
    const m = maskEl.current!;
    const w = at.x1 - at.x0, h = at.y1 - at.y0;
    const t = document.createElement("canvas");
    t.width = w; t.height = h;
    const tg = t.getContext("2d")!;
    const img = tg.createImageData(w, h);
    let any = false;
    for (let i = 0; i < mask.length; i++) if (mask[i]) { img.data[i * 4] = 255; img.data[i * 4 + 3] = 255; any = true; }
    if (!any) return false;
    const on = turn ? backFrom(turn, at) : at;
    if (on.x1 <= on.x0 || on.y1 <= on.y0) return false;
    tg.putImageData(img, 0, 0);
    const k = m.width / photo!.width;
    const mg = m.getContext("2d")!;
    if (!turn) {
      mg.drawImage(t, at.x0 * k, at.y0 * k, w * k, h * k);
      setMarks((r) => [...r, at]);
    } else {
      mg.save();
      mg.scale(k, k);
      mg.translate(photo!.width / 2, photo!.height / 2);
      mg.rotate(-turn.rad);
      mg.scale(1 / turn.q, 1 / turn.q);
      mg.translate(-turn.w / 2, -turn.h / 2);
      mg.drawImage(t, at.x0, at.y0);
      mg.restore();
      setMarks((r) => [...r, on]);
    }
    setResult(null);
    return true;
  }

  // ---------- Finding marks ----------

  /**
   * Places that may be marks are read like text: a real mark is a word, a name or a date, while
   * leaves or gravel read as nothing. If the reader can't start, the shapes' own score decides.
   */
  async function findMarks(px: ImageData, max = 6, cut?: (b: Bounds) => boolean): Promise<Found[]> {
    const { found, views } = await client.call<{ found: Found[]; views: { data: Uint8ClampedArray; width: number; height: number }[][] }>(
      "candidates", { data: px.data, width: px.width, height: px.height, max: max > 6 ? max : undefined });
    if (!found.length) return [];
    let reader: Awaited<ReturnType<typeof createLineReader>> | null = null;
    try {
      reader = readerRef.current ??= await createLineReader();
    } catch {
      return pickMarks(found.filter((f) => f.score >= 0.6), max);
    }
    const kept: Found[] = [];
    for (let i = 0; i < found.length; i++) {
      // The strokes alone read well only in the right polarity; the greys read either way.
      const [strokes, greys] = await Promise.all(views[i].map(async (v) => {
        if (v.width < 8 || v.height < 8) return 0;
        const cv = document.createElement("canvas");
        cv.width = v.width; cv.height = v.height;
        cv.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(v.data), v.width, v.height), 0, 0);
        return trustedChars(await reader.read(cv));
      }));
      if (Math.max(strokes, greys) >= SURE_ONE || Math.min(strokes, greys) >= SURE_BOTH) kept.push({ ...found[i], read: strokes });
    }
    if (max > 6 && kept.length >= 2) kept.push(...found.filter((f) => !kept.some((k) => k.box === f.box) && sameAs(f, kept, cut)));
    return pickMarks(kept, max);
  }

  /**
   * A mark repeated across the photo: the copies that couldn't be read (on a busy background)
   * still have the tone and the size of the ones that were. Only a copy the photo's edge cuts
   * (`cut`) may be shorter.
   */
  function sameAs(f: Found, read: Found[], cut?: (b: Bounds) => boolean) {
    const h = (b: Bounds) => b.y1 - b.y0, w = (b: Bounds) => b.x1 - b.x0;
    const longest = Math.max(...read.map((k) => w(k.box)));
    return read.some((k) => k.polarity === f.polarity && Math.abs(h(f.box) - h(k.box)) <= h(k.box) * 0.3)
      && w(f.box) <= longest * 1.2 && (w(f.box) >= longest * 0.85 || !!cut?.(f.box));
  }

  /** Copy of a canvas at most `side` pixels wide or tall, and its pixels. */
  function shrunk(src: HTMLCanvasElement, side: number) {
    const s = Math.min(1, side / Math.max(src.width, src.height));
    const w = Math.max(1, Math.round(src.width * s)), h = Math.max(1, Math.round(src.height * s));
    const small = document.createElement("canvas");
    small.width = w; small.height = h;
    const g = small.getContext("2d", { willReadFrequently: true })!;
    g.imageSmoothingQuality = "high";
    g.drawImage(src, 0, 0, w, h);
    return { s, px: g.getImageData(0, 0, w, h) };
  }

  /** Finds marks on a canvas (the photo, or a straightened copy) and marks them. Returns how many. */
  async function markOn(src: HTMLCanvasElement, max: number, turn?: Turn) {
    const W = src.width, H = src.height;
    const { s, px } = shrunk(src, DETECT_SIDE);
    // On a straightened copy, a box partly outside the photo is cut by its edge.
    const cut = turn && ((b: Bounds) => {
      const on = backFrom(turn, { x0: b.x0 / s, y0: b.y0 / s, x1: b.x1 / s, y1: b.y1 / s }, false);
      return on.x0 < 0 || on.y0 < 0 || on.x1 > photo!.width || on.y1 > photo!.height;
    });
    const hits = await findMarks(px, max, cut);
    const base = Math.max(3, Math.round(Math.max(px.width, px.height) / 220));
    const g = src.getContext("2d", { willReadFrequently: true })!;
    let n = 0;
    for (const f of hits) {
      // Big marks were found on a shrunk copy, with a wider pen.
      const radius = (f.terms?.r ?? base) / s;
      const bh = (f.box.y1 - f.box.y0) / s;
      // Wider along the line: the rest of a name or the symbol of a logo often sits just beside what was read.
      const padX = Math.max(12, Math.round(bh * 3)), padY = Math.max(8, Math.round(bh * 1.1));
      const at = { x0: Math.max(0, Math.floor(f.box.x0 / s) - padX), y0: Math.max(0, Math.floor(f.box.y0 / s) - padY), x1: Math.min(W, Math.ceil(f.box.x1 / s) + padX), y1: Math.min(H, Math.ceil(f.box.y1 / s) + padY) };
      const part = g.getImageData(at.x0, at.y0, at.x1 - at.x0, at.y1 - at.y0);
      // Where the mark was read, in the part's pixels: the line grows from there.
      const seed = { x0: Math.floor(f.box.x0 / s) - at.x0, y0: Math.floor(f.box.y0 / s) - at.y0, x1: Math.ceil(f.box.x1 / s) - at.x0, y1: Math.ceil(f.box.y1 / s) - at.y0 };
      const mask = await client.call<Uint8Array>("refine", { data: part.data, width: part.width, height: part.height, polarity: f.polarity, radius, grow: GROW, seed }, { transfer: [part.data.buffer] });
      if (paintMask(mask, at, turn)) n++;
    }
    return n;
  }

  /**
   * Text repeated across the photo on a slant: measure the slant, straighten a copy of the
   * photo, find the marks on it, and turn them back onto the photo.
   */
  async function markSlanted(c: HTMLCanvasElement) {
    const { px } = shrunk(c, TILT_SIDE);
    const deg = await client.call<number>("tilt", { data: px.data, width: px.width, height: px.height }, { transfer: [px.data.buffer] });
    if (!deg) return 0;
    const rad = (deg * Math.PI) / 180, cos = Math.abs(Math.cos(rad)), sin = Math.abs(Math.sin(rad));
    const rw = c.width * cos + c.height * sin, rh = c.width * sin + c.height * cos;
    const q = Math.min(1, TURN_SIDE / Math.max(rw, rh));
    const turned = document.createElement("canvas");
    turned.width = Math.round(rw * q); turned.height = Math.round(rh * q);
    const tg = turned.getContext("2d", { willReadFrequently: true })!;
    // The corners the photo doesn't cover get its average colour: no edge for the search to find.
    const avg = shrunk(c, 1).px.data;
    tg.fillStyle = `rgb(${avg[0]} ${avg[1]} ${avg[2]})`;
    tg.fillRect(0, 0, turned.width, turned.height);
    tg.translate(turned.width / 2, turned.height / 2);
    tg.rotate(rad);
    tg.scale(q, q);
    tg.imageSmoothingQuality = "high";
    tg.drawImage(c, -c.width / 2, -c.height / 2);
    return markOn(turned, MANY, { rad, q, w: turned.width, h: turned.height });
  }

  async function detect() {
    const c = work.current;
    if (!c) return;
    setBusy("detect");
    setError(null);
    try {
      let n = await markOn(c, 6);
      if (!n) n = await markSlanted(c);
      setFound(n);
    } catch (e) {
      const err = e as WorkerError;
      if (err.code !== "cancelled") setError(err.message || tr("The search for marks failed. Mark them by hand."));
    } finally {
      setBusy(null);
    }
  }

  /** Where a part of a straightened copy lies on the photo, as a rectangle around it. */
  function backFrom(turn: Turn, at: Bounds, clip = true): Bounds {
    const W = photo!.width, H = photo!.height;
    const cos = Math.cos(-turn.rad), sin = Math.sin(-turn.rad);
    const xs: number[] = [], ys: number[] = [];
    for (const [x, y] of [[at.x0, at.y0], [at.x1, at.y0], [at.x0, at.y1], [at.x1, at.y1]]) {
      const dx = (x - turn.w / 2) / turn.q, dy = (y - turn.h / 2) / turn.q;
      xs.push(W / 2 + dx * cos - dy * sin);
      ys.push(H / 2 + dx * sin + dy * cos);
    }
    if (!clip) return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
    return {
      x0: Math.max(0, Math.floor(Math.min(...xs))), y0: Math.max(0, Math.floor(Math.min(...ys))),
      x1: Math.min(W, Math.ceil(Math.max(...xs))), y1: Math.min(H, Math.ceil(Math.max(...ys))),
    };
  }

  async function wandAt(e: PointerEvent<HTMLCanvasElement>) {
    const c = work.current!;
    const r = c.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * c.width), y = Math.floor(((e.clientY - r.top) / r.height) * c.height);
    const R = 400;
    const at = { x0: Math.max(0, x - R), y0: Math.max(0, y - R), x1: Math.min(c.width, x + R), y1: Math.min(c.height, y + R) };
    const part = c.getContext("2d", { willReadFrequently: true })!.getImageData(at.x0, at.y0, at.x1 - at.x0, at.y1 - at.y0);
    try {
      const mask = await client.call<Uint8Array>("wand", { data: part.data, width: part.width, height: part.height, x: x - at.x0, y: y - at.y0, tolerance, grow: GROW }, { transfer: [part.data.buffer] });
      paintMask(mask, at);
    } catch (err) {
      setError((err as WorkerError).message);
    }
  }

  // ---------- Brush and eraser ----------

  function paintTo(e: PointerEvent<HTMLCanvasElement>) {
    const m = maskEl.current!;
    const r = m.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * m.width;
    const y = ((e.clientY - r.top) / r.height) * m.height;
    const size = (brush * m.width) / r.width;
    const g = m.getContext("2d")!;
    g.save();
    g.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over";
    g.strokeStyle = g.fillStyle = "#ff0000";
    g.lineCap = g.lineJoin = "round";
    g.lineWidth = size;
    const starting = stroke.current === null;
    const from = stroke.current ?? { x, y };
    g.beginPath();
    g.moveTo(from.x, from.y);
    g.lineTo(x, y);
    g.stroke();
    g.beginPath();
    g.arc(x, y, size / 2, 0, Math.PI * 2);
    g.fill();
    g.restore();
    stroke.current = { x, y };
    if (tool === "eraser") { setResult(null); return; }
    const k = photo!.width / m.width;
    const pad = size / 2 + 2;
    const b = { x0: Math.max(0, Math.floor((Math.min(x, from.x) - pad) * k)), y0: Math.max(0, Math.floor((Math.min(y, from.y) - pad) * k)), x1: Math.min(photo!.width, Math.ceil((Math.max(x, from.x) + pad) * k)), y1: Math.min(photo!.height, Math.ceil((Math.max(y, from.y) + pad) * k)) };
    // One rectangle per stroke, so distant strokes are filled apart.
    setMarks((list) => (!starting && list.length ? [...list.slice(0, -1), union(list[list.length - 1], b)] : [...list, b]));
    setResult(null);
  }

  // ---------- Removing ----------

  const marked = areas.length > 0 || marks.length > 0;

  async function remove() {
    const c = work.current, m = maskEl.current;
    if (!c || !m || !photo || !marked) return;
    setBusy("fill");
    setError(null);
    setProgress(0);
    try {
      const W = photo.width, H = photo.height;
      const rects = [...marks, ...areas.map((a) => areaPx(a, W, H))];
      // Marks far apart are filled one by one, each with only its own surroundings.
      const jobs = groups(rects, 48);
      const g = c.getContext("2d", { willReadFrequently: true })!;
      const step: Step = [];
      for (let j = 0; j < jobs.length; j++) {
        const area = workArea(jobs[j], W, H);
        const aw = area.x1 - area.x0, ah = area.y1 - area.y0;
        const t = document.createElement("canvas");
        t.width = aw; t.height = ah;
        const tg = t.getContext("2d", { willReadFrequently: true })!;
        tg.fillStyle = "#ff0000";
        for (const a of areas) {
          const p = areaPx(a, W, H);
          tg.fillRect(p.x0 - area.x0, p.y0 - area.y0, p.x1 - p.x0, p.y1 - p.y0);
        }
        const k = m.width / W;
        tg.imageSmoothingEnabled = false;
        tg.drawImage(m, area.x0 * k, area.y0 * k, aw * k, ah * k, 0, 0, aw, ah);
        const alpha = tg.getImageData(0, 0, aw, ah).data;
        const raw = new Uint8Array(aw * ah);
        let count = 0;
        for (let i = 0; i < raw.length; i++) if (alpha[i * 4 + 3] > 40) { raw[i] = 1; count++; }
        if (!count) continue;
        const mask = k < 1 ? dilate(raw, aw, ah, Math.ceil(1 / k)) : raw;
        const before = g.getImageData(area.x0, area.y0, aw, ah);
        const copy = new Uint8ClampedArray(before.data);
        const out = await client.call<{ data: Uint8ClampedArray }>("fill", { data: copy, width: aw, height: ah, mask }, {
          transfer: [copy.buffer, mask.buffer],
          onProgress: (p) => setProgress((j + p) / jobs.length),
        });
        const after = new ImageData(new Uint8ClampedArray(out.data), aw, ah);
        g.putImageData(after, area.x0, area.y0);
        step.push({ area, before, after });
      }
      if (!step.length) {
        setError(tr("Nothing is marked any more. Paint over the watermark first."));
        return;
      }
      setSteps((s) => ({ done: [...s.done, step].slice(-20), undone: [] }));
      clearMarks();
      setFound(null);
      setResult(null);
    } catch (e) {
      const err = e as WorkerError;
      if (err.code !== "cancelled") setError(err.message || tr("The area couldn't be filled. Try again."));
    } finally {
      setBusy(null);
    }
  }

  function undo() {
    const s = steps.done[steps.done.length - 1];
    if (!s) return;
    const g = work.current!.getContext("2d")!;
    for (const p of [...s].reverse()) g.putImageData(p.before, p.area.x0, p.area.y0);
    setSteps({ done: steps.done.slice(0, -1), undone: [s, ...steps.undone] });
    setResult(null);
  }
  function redo() {
    const s = steps.undone[0];
    if (!s) return;
    const g = work.current!.getContext("2d")!;
    for (const p of s) g.putImageData(p.after, p.area.x0, p.area.y0);
    setSteps({ done: [...steps.done, s], undone: steps.undone.slice(1) });
    setResult(null);
  }

  // ---------- Saving ----------

  const sameType = photo && ["image/jpeg", "image/png", "image/webp"].includes(photo.type) ? photo.type : "image/png";
  const lossy = sameType !== "image/png";

  async function save() {
    const c = work.current;
    if (!c || !photo) return;
    const type = output === "png" ? "image/png" : sameType;
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, type, JPEG_QUALITY));
    if (!blob) { setError(tr("The image couldn't be saved. Try again.")); return; }
    // The original's colour profile and camera details go back in.
    let bytes: Uint8Array = new Uint8Array(await blob.arrayBuffer());
    if (blob.type === "image/jpeg") bytes = writeJpegMeta(bytes, photo.meta);
    else if (blob.type === "image/png") bytes = await writePngIcc(bytes, photo.meta.icc);
    const final = new Blob([bytes as BlobPart], { type: blob.type });
    const name = `${baseName(photo.file.name)}-clean.${FORMAT_EXT[blob.type] ?? "png"}`;
    setResult({ blob: final, name });
    downloadBlob(final, name);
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
  const tools: [Tool, string, typeof Brush][] = [["brush", tr("Brush"), Brush], ["eraser", tr("Eraser"), Eraser], ["wand", tr("Click a mark"), MousePointerClick], ["box", tr("Boxes"), Square]];
  const hint = {
    brush: tr("Paint over the watermark, with a little margin. Then press Remove."),
    eraser: tr("Paint over the red parts you want to keep."),
    wand: tr("Click on the watermark: the area of the same colour around the click is marked. Raise the tolerance to take more."),
    box: tr("Drag on the photo to draw a box around the watermark, or add one and move it with the arrow keys. Then press Remove."),
  }[tool];

  return (
    <div className="flex flex-col gap-4" onKeyDown={(e) => {
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      else if (mod && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) { e.preventDefault(); redo(); }
    }}>
      <div role="toolbar" aria-label={tr("Marking tools")} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface p-2">
        <Button size="sm" variant="secondary" loading={busy === "detect"} disabled={!!busy} icon={<ScanSearch className="size-4" aria-hidden="true" />} onClick={() => void detect()}>{tr("Find marks automatically")}</Button>
        <div className="flex flex-wrap rounded-md border border-border-input p-0.5" role="radiogroup" aria-label={tr("How to mark")}>
          {tools.map(([v, label, Icon]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={tool === v}
              onClick={() => setTool(v)}
              className={clsx("flex items-center gap-1.5 rounded px-2.5 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-focus", tool === v ? "bg-accent text-on-accent" : "text-secondary hover:bg-surface-2")}
            >
              <Icon className="size-4" aria-hidden="true" />{label}
            </button>
          ))}
        </div>
        {(tool === "brush" || tool === "eraser") && (
          <div className="w-40"><Slider label={tr("Brush size")} min={6} max={120} value={brush} format={(v) => `${v} px`} onChange={(e) => setBrush(Number(e.target.value))} /></div>
        )}
        {tool === "wand" && (
          <div className="w-40"><Slider label={tr("Tolerance")} min={5} max={120} value={tolerance} onChange={(e) => setTolerance(Number(e.target.value))} /></div>
        )}
        {tool === "box" && (
          <Button size="sm" variant="secondary" icon={<Plus className="size-4" aria-hidden="true" />} onClick={() => { const a = newArea(); setAreas([...areas, a]); setSelected(a.id); setResult(null); }}>{tr("Add a box")}</Button>
        )}
        <Button size="sm" variant="ghost" disabled={!marked || !!busy} icon={<Trash2 className="size-4" aria-hidden="true" />} onClick={clearMarks}>{tr("Clear the marks")}</Button>
        <span className="ml-auto flex items-center gap-1">
          <IconButton size="sm" aria-label={tr("Undo")} title={tr("Undo") + " (Ctrl+Z)"} disabled={!!busy || !steps.done.length} onClick={undo}><Undo2 className="size-4" aria-hidden="true" /></IconButton>
          <IconButton size="sm" aria-label={tr("Redo")} title={tr("Redo") + " (Ctrl+Y)"} disabled={!!busy || !steps.undone.length} onClick={redo}><Redo2 className="size-4" aria-hidden="true" /></IconButton>
        </span>
      </div>

      <div ref={boxRef} className="flex justify-center rounded-lg bg-surface-2 p-3">
        <div className="relative" style={{ width: shownW, height: shownH }}>
          <canvas ref={work} role="img" aria-label={tr("Your photo, {w} × {h} pixels", { w: W, h: H })} className="absolute inset-0 size-full" />
          <canvas
            ref={maskEl}
            aria-hidden="true"
            className={clsx("absolute inset-0 size-full touch-none opacity-50", tool !== "box" && !busy ? "cursor-crosshair" : "pointer-events-none")}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              if (tool === "wand") { void wandAt(e); return; }
              e.currentTarget.setPointerCapture(e.pointerId);
              stroke.current = null;
              paintTo(e);
            }}
            onPointerMove={(e) => { if (stroke.current) paintTo(e); }}
            onPointerUp={() => { stroke.current = null; }}
            onPointerCancel={() => { stroke.current = null; }}
          />
          <AreaBoxes
            areas={areas}
            onChange={(a) => { setAreas(a); setResult(null); }}
            selected={selected}
            onSelect={setSelected}
            disabled={tool !== "box" || !!busy}
            label={tr("Boxes over the photo")}
          />
          {peek && originalUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- the user's own original, for comparison
            <img src={originalUrl} alt={tr("The original photo")} className="pointer-events-none absolute inset-0 size-full" />
          )}
        </div>
      </div>
      <p className="text-sm text-secondary">{hint}</p>

      <div aria-live="polite">
        {busy === "detect" ? <StatusBar>{tr("Looking for watermarks, dates and logos…")}</StatusBar>
          : found !== null && found > 0 ? <StatusBar tone="success">{tr("Marks found: {n}. They are shown in red: check them, erase what should stay, then press Remove.", { n: found })}</StatusBar>
            : found === 0 ? <StatusBar>{tr("No watermark was found by itself. Mark it with the brush, a click or a box.")}</StatusBar>
              : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" loading={busy === "fill"} disabled={!marked || !!busy} icon={<Wand2 className="size-4" aria-hidden="true" />} onClick={() => void remove()}>{tr("Remove the marked area")}</Button>
        <Button
          variant="secondary"
          disabled={!steps.done.length || !!busy}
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
      {busy === "fill" && <ProgressBar value={progress || undefined} label={tr("Filling the area")} />}

      <div aria-live="polite">
        {error ? <StatusBar tone="error">{error}</StatusBar>
          : result ? <StatusBar tone="success">{tr("Done: {size}. Saved as {name}.", { size: formatBytes(result.blob.size, tr.locale), name: result.name })}</StatusBar>
            : steps.done.length ? <StatusBar>{tr("Areas removed: {n}. Mark more, or download the photo.", { n: steps.done.length })}</StatusBar>
              : null}
      </div>
      <p className="text-xs text-muted">{tr("Only remove marks from photos you own or have permission to edit: a watermark often protects someone's work.")}</p>

      <div className="flex flex-col gap-3 border-t border-border pt-4">
        {lossy && (
          <div className="max-w-sm">
            <Field label={tr("Save as")} hint={tr("Only the areas you removed change. The size, the colour profile and the camera details stay as they were.")}>
              {({ id, describedBy }) => (
                <Select id={id} aria-describedby={describedBy} value={output} onChange={(e) => { setOutput(e.target.value as Output); setResult(null); }}>
                  <option value="same">{tr("{format}, best quality", { format: sameType === "image/webp" ? "WebP" : "JPEG" })}</option>
                  <option value="png">{tr("PNG, no loss at all (bigger file)")}</option>
                </Select>
              )}
            </Field>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" disabled={!!busy || !steps.done.length} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => void save()}>{tr("Download the photo")}</Button>
          <Button variant="ghost" disabled={!!busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { client.cancel(); setPhoto(null); setResult(null); setError(null); }}>{tr("Choose another image")}</Button>
        </div>
      </div>
    </div>
  );
}
