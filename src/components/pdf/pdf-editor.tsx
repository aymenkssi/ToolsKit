"use client";

import { clsx } from "clsx";
import {
  Bold, CalendarDays, Italic, Download, Eraser, Highlighter, ImagePlus, MousePointer2, PenLine, Redo2, RotateCcw, Signature, Square, Trash2, Type, Undo2,
} from "lucide-react";
import { useEffect, useReducer, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Select } from "@/components/ui/forms";
import { usePdfFile } from "@/components/pages/pdf-intake";
import { PdfSummary } from "@/components/pages/pdf-summary";
import { PageCanvas, usePdfView, useWidth } from "./page-canvas";
import { SignatureDialog } from "./signature-dialog";
import { prepareImage, type PreparedImage } from "@/lib/image-prep";
import { LINE_HEIGHT, fitRatio, moveItem, replaceLine, type EditItem, type FontFamily, type RectStyle, type TextItem, type TextLine } from "@/lib/pdf-edit";
import { fontStyle, pageLines, type ViewDoc } from "@/lib/pdf-view";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { intlLocale } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";
import type { WorkerError } from "@/lib/worker-client";

type Tool = "select" | "text" | "pen" | RectStyle;

// What the user writes and draws with: ink colours for their document, not interface colours.
const DEFAULT_COLOR: Record<Exclude<Tool, "select">, string> = { text: "#111111", pen: "#1e3a8a", box: "#c81e1e", highlight: "#ffe066", whiteout: "#ffffff" };
const CSS_FONT: Record<FontFamily, string> = {
  sans: "Helvetica, Arial, sans-serif",
  serif: "'Times New Roman', Times, serif",
  mono: "'Courier New', Courier, monospace",
};
// Text widths in the browser's own fonts, for squeezing a retyped line to the width it had.
let ruler: CanvasRenderingContext2D | null = null;
function cssWidth(text: string, item: TextItem) {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return 0;
  ruler.font = `${item.italic ? "italic " : ""}${item.bold ? 700 : 400} 100px ${CSS_FONT[item.font]}`;
  return (ruler.measureText(text).width * item.size) / 100;
}
const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64];
const WIDTHS = [1, 2, 3, 5, 8];
const MAX_PAGE_WIDTH = 920;

// ---------- Items with undo ----------

type History = { items: EditItem[]; past: EditItem[][]; future: EditItem[][] };
type Action =
  | { type: "set"; fn: (items: EditItem[]) => EditItem[]; record: boolean }
  | { type: "checkpoint" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "reset" };

function reducer(h: History, a: Action): History {
  switch (a.type) {
    case "set": {
      const items = a.fn(h.items);
      if (items === h.items) return h;
      return a.record ? { items, past: [...h.past, h.items].slice(-200), future: [] } : { ...h, items };
    }
    case "checkpoint":
      return { items: h.items, past: [...h.past, h.items].slice(-200), future: [] };
    case "undo":
      return h.past.length ? { items: h.past[h.past.length - 1], past: h.past.slice(0, -1), future: [h.items, ...h.future] } : h;
    case "redo":
      return h.future.length ? { items: h.future[0], past: [...h.past, h.items], future: h.future.slice(1) } : h;
    case "reset":
      return { items: [], past: [], future: [] };
  }
}

/**
 * Reads the colours of a line from the drawn page: the most common colour in its box is
 * the paper behind it, and the pixel furthest from that is the ink.
 */
function sampleLook(canvas: HTMLCanvasElement | null, line: TextLine, scale: number) {
  const fallback = { color: "#000000", background: "#ffffff" };
  if (!canvas || !canvas.width) return fallback;
  const ratio = canvas.width / canvas.getBoundingClientRect().width || 1;
  const k = scale * ratio;
  const x = Math.max(0, Math.floor(line.x * k));
  const y = Math.max(0, Math.floor(line.top * k));
  const w = Math.min(canvas.width - x, Math.ceil(line.w * k));
  const h = Math.min(canvas.height - y, Math.ceil(line.h * k));
  if (w < 1 || h < 1) return fallback;
  try {
    const data = canvas.getContext("2d", { willReadFrequently: true })!.getImageData(x, y, w, h).data;
    const counts = new Map<number, number>();
    for (let i = 0; i < data.length; i += 4) {
      const q = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);
      counts.set(q, (counts.get(q) ?? 0) + 1);
    }
    let bgKey = 0, best = -1;
    for (const [q, n] of counts) if (n > best) { best = n; bgKey = q; }
    // The average of the pixels in the winning bucket, so the paper colour is exact.
    const bg = [0, 0, 0];
    let ink = [0, 0, 0], far = -1, inBg = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      if ((((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)) === bgKey) { bg[0] += r; bg[1] += g; bg[2] += b; inBg++; }
    }
    for (let c = 0; c < 3; c++) bg[c] = Math.round(bg[c] / inBg);
    for (let i = 0; i < data.length; i += 4) {
      const d = Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]);
      if (d > far) { far = d; ink = [data[i], data[i + 1], data[i + 2]]; }
    }
    const hex = (c: number[]) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
    return { background: hex(bg), color: far > 60 ? hex(ink) : "#000000" };
  } catch {
    return fallback;
  }
}

const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()));

// ---------- One item on a page ----------

type Drag = { id: string; mode: "move" | "resize"; x0: number; y0: number; item: EditItem; moved: boolean };

function ItemView({
  item, scale, selected, editing, interactive, onPointerDown, onKeyDown, onDoubleClick, onText, onEndEdit, describedBy,
}: {
  item: EditItem;
  scale: number;
  selected: boolean;
  editing: boolean;
  interactive: boolean;
  onPointerDown: (e: PointerEvent, mode: "move" | "resize") => void;
  onKeyDown: (e: KeyboardEvent) => void;
  onDoubleClick: () => void;
  onText: (text: string) => void;
  onEndEdit: () => void;
  describedBy: string;
}) {
  const tr = useT();
  const ring = selected ? "outline-2 outline-offset-2 outline-accent" : interactive ? "hover:outline-1 hover:outline-offset-2 hover:outline-border-strong" : "";
  const common = {
    tabIndex: interactive ? 0 : -1,
    "data-item": item.id,
    "aria-describedby": describedBy,
    onKeyDown,
    onPointerDown: (e: PointerEvent) => onPointerDown(e, "move"),
    onDoubleClick,
  };
  const handle = (item.kind === "rect" || item.kind === "image") && selected && (
    <span
      aria-hidden="true"
      onPointerDown={(e) => { e.stopPropagation(); onPointerDown(e, "resize"); }}
      className="absolute -right-2 -bottom-2 size-4 cursor-nwse-resize rounded-sm border-2 border-accent bg-surface"
    />
  );
  const pe: CSSProperties = { pointerEvents: interactive ? "auto" : "none", touchAction: "none" };

  if (item.kind === "text") {
    const style: CSSProperties = {
      ...pe,
      left: item.x * scale,
      top: item.y * scale,
      fontFamily: CSS_FONT[item.font],
      fontWeight: item.bold ? 700 : 400,
      fontStyle: item.italic ? "italic" : "normal",
      fontSize: item.size * scale,
      lineHeight: LINE_HEIGHT,
      color: item.color,
    };
    const squeeze = typeof document === "undefined" ? 1 : fitRatio(item.fit, (t) => cssWidth(t, item));
    if (squeeze !== 1) Object.assign(style, { transform: `scaleX(${squeeze})`, transformOrigin: "0 0" });
    if (editing) {
      const lines = item.text.split("\n");
      return (
        <textarea
          autoFocus
          aria-label={tr("Text on the page")}
          value={item.text}
          rows={lines.length}
          cols={Math.max(4, ...lines.map((l) => l.length + 1))}
          onChange={(e) => onText(e.target.value)}
          onBlur={onEndEdit}
          onKeyDown={(e) => { if (e.key === "Escape") (e.target as HTMLTextAreaElement).blur(); }}
          className="absolute resize-none overflow-hidden border-0 bg-transparent p-0 whitespace-pre outline-2 outline-offset-2 outline-accent"
          style={{ ...style, fieldSizing: "content", minWidth: "2ch" } as CSSProperties}
        />
      );
    }
    return (
      <div {...common} role="button" aria-label={item.cover && !item.text ? tr("Deleted text") : tr("Text: {text}", { text: item.text || "…" })} className={clsx("absolute cursor-move whitespace-pre select-none", ring)} style={style}>
        {item.text || " "}
      </div>
    );
  }

  if (item.kind === "ink") {
    const xs = item.points.map((p) => p[0]);
    const ys = item.points.map((p) => p[1]);
    const pad = item.width;
    const x = Math.min(...xs) - pad;
    const y = Math.min(...ys) - pad;
    const w = Math.max(...xs) - x + pad;
    const h = Math.max(...ys) - y + pad;
    return (
      <div {...common} role="button" aria-label={tr("Drawing")} className={clsx("absolute cursor-move", ring)} style={{ ...pe, left: x * scale, top: y * scale, width: w * scale, height: h * scale }}>
        <svg aria-hidden="true" className="size-full overflow-visible" viewBox={`${x} ${y} ${w} ${h}`}>
          <polyline points={item.points.map((p) => p.join(",")).join(" ")} fill="none" stroke={item.color} strokeWidth={item.width} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    );
  }

  const box: CSSProperties = { ...pe, left: item.x * scale, top: item.y * scale, width: item.w * scale, height: item.h * scale };
  if (item.kind === "image") {
    return (
      <div {...common} role="button" aria-label={tr("Image")} className={clsx("absolute cursor-move", ring)} style={box}>
        {/* eslint-disable-next-line @next/next/no-img-element -- local image the user added */}
        <img src={item.url} alt="" draggable={false} className="size-full select-none" />
        {handle}
      </div>
    );
  }
  const label = item.style === "highlight" ? tr("Highlight") : item.style === "whiteout" ? tr("White-out") : tr("Box");
  const look: CSSProperties =
    item.style === "box"
      ? { border: `${Math.max(1, item.width * scale)}px solid ${item.color}` }
      : item.style === "highlight"
        ? { background: item.color, mixBlendMode: "multiply" }
        : { background: item.color, boxShadow: selected ? undefined : "0 0 0 1px rgb(0 0 0 / .08)" };
  return (
    <div {...common} role="button" aria-label={label} className={clsx("absolute cursor-move", ring)} style={{ ...box, ...look }}>
      {handle}
    </div>
  );
}

// ---------- One page with its items ----------

type Draft = { page: number; kind: "pen"; points: [number, number][] } | { page: number; kind: "rect"; x0: number; y0: number; x1: number; y1: number };

/** The page's own lines of text, read once the page comes near the screen. */
function usePageLines(view: ViewDoc, index: number, enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === "undefined");
  const [lines, setLines] = useState<{ view: ViewDoc; list: TextLine[] } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || near || !el) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [enabled, near]);
  useEffect(() => {
    if (!enabled || !near) return;
    let alive = true;
    pageLines(view.doc, index).then((list) => alive && setLines({ view, list }), () => alive && setLines({ view, list: [] }));
    return () => { alive = false; };
  }, [enabled, near, view, index]);
  return [ref, lines && lines.view === view ? lines.list : []] as const;
}

function PageLayer({
  view, index, width, items, tool, draft, children, onPointerDown, onPointerMove, onPointerUp, onKeyDown, onFocus, lineEditing, covers, onEditLine,
}: {
  view: ViewDoc;
  index: number;
  width: number;
  items: ReactNode;
  lineEditing: boolean;
  covers: TextItem[];
  onEditLine: (page: number, line: TextLine, scale: number, el: HTMLElement) => void;
  tool: Tool;
  draft: Draft | null;
  children?: ReactNode;
  onPointerDown: (e: PointerEvent<HTMLDivElement>, page: number, scale: number) => void;
  onPointerMove: (e: PointerEvent<HTMLDivElement>, page: number, scale: number) => void;
  onPointerUp: (e: PointerEvent<HTMLDivElement>, page: number, scale: number) => void;
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>, page: number) => void;
  onFocus: (page: number) => void;
}) {
  const tr = useT();
  const size = view.sizes[index];
  const scale = width / size.width;
  const cursor = tool === "select" ? "default" : tool === "text" ? "text" : "crosshair";
  const [linesRef, lines] = usePageLines(view, index, lineEditing);
  const replaced = new Set(covers.map((c) => c.cover!.key));
  return (
    <section aria-label={tr("Page {n} of {total}", { n: index + 1, total: view.sizes.length })} className="flex flex-col items-center gap-1.5">
      <div
        ref={linesRef}
        tabIndex={0}
        data-page={index}
        aria-label={tr("Page {n}: press Enter to add the chosen tool in the middle", { n: index + 1 })}
        className="relative overflow-hidden shadow-card outline-offset-4 focus-visible:outline-2 focus-visible:outline-focus"
        style={{ width, height: size.height * scale, cursor, touchAction: tool === "select" ? "pan-y" : "none" }}
        onPointerDown={(e) => onPointerDown(e, index, scale)}
        onPointerMove={(e) => onPointerMove(e, index, scale)}
        onPointerUp={(e) => onPointerUp(e, index, scale)}
        onKeyDown={(e) => onKeyDown(e, index)}
        onFocus={() => onFocus(index)}
      >
        <PageCanvas view={view} index={index} width={width} className="pointer-events-none absolute inset-0" />
        {covers.map((c) => (
          <div key={c.id} aria-hidden="true" className="pointer-events-none absolute" style={{ left: c.cover!.x * scale, top: c.cover!.y * scale, width: c.cover!.w * scale, height: c.cover!.h * scale, background: c.cover!.color }} />
        ))}
        {lineEditing && lines.filter((l) => !replaced.has(l.key)).map((l) => (
          <button
            key={l.key}
            type="button"
            data-line={l.key}
            aria-label={tr("Edit the text: {text}", { text: l.text })}
            title={tr("Click to edit this text")}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => onEditLine(index, l, scale, e.currentTarget)}
            className="absolute cursor-text rounded-xs outline-offset-1 hover:bg-accent-soft/40 hover:outline-1 hover:outline-dashed hover:outline-accent focus-visible:outline-2 focus-visible:outline-focus"
            style={{ left: l.x * scale, top: l.top * scale, width: l.w * scale, height: l.h * scale }}
          />
        ))}
        <div className="pointer-events-none absolute inset-0 *:pointer-events-auto">{items}</div>
        {draft && draft.page === index && (
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" viewBox={`0 0 ${size.width} ${size.height}`}>
            {draft.kind === "pen" ? (
              <polyline points={draft.points.map((p) => p.join(",")).join(" ")} fill="none" className="stroke-accent" strokeWidth={2} strokeLinecap="round" />
            ) : (
              <rect x={Math.min(draft.x0, draft.x1)} y={Math.min(draft.y0, draft.y1)} width={Math.abs(draft.x1 - draft.x0)} height={Math.abs(draft.y1 - draft.y0)} className="fill-accent-soft stroke-accent" fillOpacity={0.4} strokeDasharray="4 3" />
            )}
          </svg>
        )}
        {children}
      </div>
      <p className="text-xs text-muted tabular-nums" aria-hidden="true">{index + 1} / {view.sizes.length}</p>
    </section>
  );
}

// ---------- The editor ----------

export function PdfEditor({ slug, mode = "edit" }: { slug: string; mode?: "edit" | "sign" }) {
  const tr = useT();
  const toast = useToast();
  const { client, pdf, reading, error, setError, open, sample, reset } = usePdfFile(slug);
  const { view, failed } = usePdfView(pdf?.file ?? null);
  const [colRef, colWidth] = useWidth<HTMLDivElement>();
  const [hist, dispatch] = useReducer(reducer, { items: [], past: [], future: [] });
  const items = hist.items;
  const [tool, setTool] = useState<Tool>("select");
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [style, setStyle] = useState({ font: "sans" as FontFamily, size: 14, bold: false, italic: false, colors: DEFAULT_COLOR, width: 2 });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [signOpen, setSignOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; name: string; replaced: number } | null>(null);
  const drag = useRef<Drag | null>(null);
  const currentPage = useRef(0);
  const imageInput = useRef<HTMLInputElement>(null);
  const helpId = "pdf-editor-item-help";

  const pageWidth = Math.max(120, Math.min(colWidth, MAX_PAGE_WIDTH));
  const sel = items.find((i) => i.id === selected) ?? null;

  const set = (fn: (items: EditItem[]) => EditItem[], record = true) => {
    setResult(null);
    dispatch({ type: "set", fn, record });
  };
  const update = (id: string, patch: Partial<EditItem>, record = true) => set((list) => list.map((i) => (i.id === id ? ({ ...i, ...patch } as EditItem) : i)), record);
  const remove = (id: string) => {
    set((list) => list.filter((i) => i.id !== id));
    setSelected(null);
    setEditing(null);
  };

  // A new file starts with a clean page.
  const [seen, setSeen] = useState<File | null>(null);
  if (pdf && pdf.file !== seen) {
    setSeen(pdf.file);
    dispatch({ type: "reset" });
    setSelected(null);
    setEditing(null);
    setResult(null);
  }

  useEffect(() => {
    publishOutput(slug, result ? { files: [new File([result.blob], result.name, { type: "application/pdf" })] } : null);
  }, [slug, result]);

  // Ctrl+Z / Ctrl+Y anywhere in the editor, except while typing in a field.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [role=dialog]")) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); dispatch({ type: "undo" }); }
      else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); dispatch({ type: "redo" }); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toPt = (e: PointerEvent<HTMLElement>, scale: number): [number, number] => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale];
  };

  function addText(page: number, x: number, y: number, text = "") {
    const it: TextItem = { kind: "text", id: uid(), page, x, y, text, size: style.size, color: style.colors.text, font: style.font, bold: style.bold, italic: style.italic };
    set((list) => [...list, it]);
    setSelected(it.id);
    setEditing(text ? null : it.id);
    setTool("select");
  }

  function addRect(page: number, kind: RectStyle, x: number, y: number, w: number, h: number) {
    const it: EditItem = { kind: "rect", id: uid(), page, x, y, w, h, style: kind, color: style.colors[kind], width: style.width };
    set((list) => [...list, it]);
    setSelected(it.id);
    setTool("select");
  }

  function addImage(img: PreparedImage, maxWidth: number) {
    const page = Math.min(currentPage.current, (view?.sizes.length ?? 1) - 1);
    const size = view!.sizes[page];
    const w = Math.min(maxWidth, size.width * 0.6, (img.width * 72) / 96);
    const h = (w * img.height) / img.width;
    const it: EditItem = { kind: "image", id: uid(), page, x: (size.width - w) / 2, y: (size.height - h) / 2, w, h, mime: img.mime, bytes: img.bytes, url: img.url };
    set((list) => [...list, it]);
    setSelected(it.id);
    setTool("select");
    // Bring it into view and let the keyboard take it from there.
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-item="${it.id}"]`)?.focus());
  }

  function onPagePointerDown(e: PointerEvent<HTMLDivElement>, page: number, scale: number) {
    currentPage.current = page;
    // Items handle their own presses; a press inside the text being typed stays there.
    if (e.button !== 0 || (e.target as HTMLElement).closest("textarea")) return;
    const [x, y] = toPt(e, scale);
    if (tool === "select") {
      setSelected(null);
      return;
    }
    if (tool === "text") {
      e.preventDefault();
      addText(page, x, Math.max(0, y - style.size * 0.6));
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraft(tool === "pen" ? { page, kind: "pen", points: [[x, y]] } : { page, kind: "rect", x0: x, y0: y, x1: x, y1: y });
  }

  function onPagePointerMove(e: PointerEvent<HTMLDivElement>, page: number, scale: number) {
    const d = drag.current;
    if (d) {
      const dx = (e.clientX - d.x0) / scale;
      const dy = (e.clientY - d.y0) / scale;
      if (!d.moved && Math.hypot(dx, dy) * scale < 3) return;
      if (!d.moved) {
        d.moved = true;
        dispatch({ type: "checkpoint" });
      }
      const size = view!.sizes[d.item.page];
      if (d.mode === "move") {
        set((list) => list.map((i) => (i.id === d.id ? moveItem(d.item, dx, dy) : i)), false);
      } else if (d.item.kind === "rect" || d.item.kind === "image") {
        let w = Math.max(4, Math.min(size.width - d.item.x, d.item.w + dx));
        let h = Math.max(4, Math.min(size.height - d.item.y, d.item.h + dy));
        if (d.item.kind === "image") {
          const ratio = d.item.h / d.item.w;
          h = w * ratio;
          if (d.item.y + h > size.height) { h = size.height - d.item.y; w = h / ratio; }
        }
        set((list) => list.map((i) => (i.id === d.id ? { ...d.item, w, h } : i)), false);
      }
      return;
    }
    if (!draft || draft.page !== page) return;
    const [x, y] = toPt(e, scale);
    if (draft.kind === "pen") {
      const last = draft.points[draft.points.length - 1];
      if (Math.hypot(x - last[0], y - last[1]) > 0.8) setDraft({ ...draft, points: [...draft.points, [x, y]] });
    } else setDraft({ ...draft, x1: x, y1: y });
  }

  function onPagePointerUp(_e: PointerEvent<HTMLDivElement>, page: number) {
    const d = drag.current;
    if (d) {
      drag.current = null;
      // A press on a text without moving it opens it for typing. (The page holds the
      // pointer during a press, so the text itself never receives click or double-click.)
      if (!d.moved && d.mode === "move" && d.item.kind === "text" && editing !== d.id) {
        dispatch({ type: "checkpoint" });
        setEditing(d.id);
      }
      return;
    }
    if (!draft || draft.page !== page) return;
    setDraft(null);
    if (draft.kind === "pen") {
      if (draft.points.length < 2) return;
      const it: EditItem = { kind: "ink", id: uid(), page, points: draft.points.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]), color: style.colors.pen, width: style.width };
      set((list) => [...list, it]);
      return;
    }
    const kind = tool as RectStyle;
    let x = Math.min(draft.x0, draft.x1);
    let y = Math.min(draft.y0, draft.y1);
    let w = Math.abs(draft.x1 - draft.x0);
    let h = Math.abs(draft.y1 - draft.y0);
    if (w < 4 && h < 4) {
      // A click rather than a drag: a sensible default size around that point.
      [w, h] = kind === "box" ? [140, 80] : [140, style.size * 1.4];
      x -= w / 2;
      y -= h / 2;
    }
    addRect(page, kind, x, y, w, h);
  }

  function onPageKey(e: KeyboardEvent<HTMLDivElement>, page: number) {
    if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    const size = view!.sizes[page];
    if (tool === "text") addText(page, size.width / 2 - 40, size.height / 2);
    else if (tool === "highlight" || tool === "whiteout") addRect(page, tool, size.width / 2 - 70, size.height / 2 - 10, 140, 20);
    else if (tool === "box") addRect(page, "box", size.width / 2 - 70, size.height / 2 - 40, 140, 80);
  }

  function onItemKey(e: KeyboardEvent, it: EditItem) {
    const step = e.shiftKey ? 10 : 1;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      set((list) => list.map((i) => (i.id === it.id ? moveItem(i, ...moves[e.key]) : i)));
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      remove(it.id);
      document.querySelector<HTMLElement>(`[data-page="${it.page}"]`)?.focus();
    } else if (e.key === "Enter" && it.kind === "text") {
      e.preventDefault();
      dispatch({ type: "checkpoint" });
      setEditing(it.id);
    } else if (e.key === "Escape") {
      setSelected(null);
      (e.currentTarget as HTMLElement).blur();
    }
  }

  function onItemPointerDown(e: PointerEvent, it: EditItem, mode: "move" | "resize") {
    if (e.button !== 0) return;
    e.stopPropagation();
    currentPage.current = it.page;
    if (tool === "text" && it.kind === "text") {
      dispatch({ type: "checkpoint" });
      setSelected(it.id);
      setEditing(it.id);
      setTool("select");
      return;
    }
    setSelected(it.id);
    if (editing && editing !== it.id) setEditing(null);
    // Capture on the page, so the drag continues even if the pointer outruns the item.
    const page = (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-page]");
    page?.setPointerCapture(e.pointerId);
    drag.current = { id: it.id, mode, x0: e.clientX, y0: e.clientY, item: it, moved: false };
  }

  function endEdit(id: string) {
    setEditing(null);
    const it = items.find((i) => i.id === id);
    if (it?.kind === "text" && !it.cover && !it.text.trim()) set((list) => list.filter((i) => i.id !== id), false);
  }

  // Style changes apply to the selected item, and become the default for the next one.
  function changeStyle(patch: Partial<{ font: FontFamily; size: number; bold: boolean; italic: boolean; width: number; color: string }>) {
    const { color, ...rest } = patch;
    const kind: Exclude<Tool, "select"> | null = sel
      ? sel.kind === "text" ? "text" : sel.kind === "ink" ? "pen" : sel.kind === "rect" ? sel.style : null
      : tool === "select" ? null : tool;
    setStyle((s) => ({ ...s, ...rest, colors: color && kind ? { ...s.colors, [kind]: color } : s.colors }));
    if (sel) update(sel.id, { ...rest, ...(color ? { color } : {}) } as Partial<EditItem>);
  }

  async function addImageFile(file: File) {
    try {
      addImage(await prepareImage(file), 240);
    } catch {
      setError(tr("This image couldn't be opened. Try a PNG or JPEG."));
    }
  }

  function addDate() {
    const page = Math.min(currentPage.current, (view?.sizes.length ?? 1) - 1);
    const size = view!.sizes[page];
    const today = new Date().toLocaleDateString(intlLocale(tr.locale), { day: "numeric", month: "long", year: "numeric" });
    addText(page, size.width / 2 - 50, size.height / 2 + 40, today);
  }

  // A line of the PDF's own text becomes editable text over a cover that hides the original.
  async function editLine(page: number, line: TextLine, scale: number, el: HTMLElement) {
    currentPage.current = page;
    const canvas = el.closest("[data-page]")?.querySelector("canvas") ?? null;
    const look = sampleLook(canvas, line, scale);
    const it = replaceLine(line, page, uid(), { ...look, ...(await fontStyle(view!.doc, page, line.fontName)) });
    set((list) => [...list, it]);
    setSelected(it.id);
    setEditing(it.id);
    setTool("select");
  }

  async function save() {
    if (!pdf) return;
    setBusy(true);
    setError(null);
    setEditing(null);
    try {
      const bytes = await pdf.file.arrayBuffer();
      // Object URLs only mean something on this page: leave them out.
      const payload = items.map((i) => (i.kind === "image" ? { ...i, url: "" } : i));
      const r = await client.call<{ bytes: Uint8Array; replaced: number }>("edit", { bytes, items: payload }, { transfer: [bytes] });
      const name = `${baseName(pdf.file.name)}-${mode === "sign" ? "signed" : "edited"}.pdf`;
      const res = { blob: new Blob([r.bytes as BlobPart], { type: "application/pdf" }), name, replaced: r.replaced };
      setResult(res);
      downloadBlob(res.blob, name);
      toast(tr("PDF downloaded"));
    } catch (e) {
      const err = e as WorkerError;
      if (err.code !== "cancelled") setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // ---------- Screens ----------

  if (reading || (pdf && !view && !failed)) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-border px-6 py-16 text-sm text-secondary">
        <p>{tr("Reading the PDF…")}</p>
        <div className="w-48"><ProgressBar label={tr("Reading the PDF")} /></div>
      </div>
    );
  }

  if (!pdf || !view) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone
          title={mode === "sign" ? tr("Drop a PDF to sign") : tr("Drop a PDF to edit")}
          accept={[".pdf", "application/pdf"]}
          acceptLabel={tr("One PDF · up to 200 MB")}
          onFiles={(f) => void open(f[0])}
          onSample={() => void sample(2, mode === "sign" ? tr("Sample contract") : tr("Sample letter"))}
          sampleLabel={tr("Try a 2-page sample")}
        />
        {failed && <StatusBar tone="error">{tr("This file couldn't be read as a PDF. It may be damaged.")}</StatusBar>}
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const tools: { id: Tool; label: string; icon: ReactNode }[] = [
    { id: "select", label: tr("Select"), icon: <MousePointer2 className="size-4" aria-hidden="true" /> },
    { id: "text", label: tr("Text"), icon: <Type className="size-4" aria-hidden="true" /> },
    { id: "pen", label: tr("Draw"), icon: <PenLine className="size-4" aria-hidden="true" /> },
    { id: "highlight", label: tr("Highlight"), icon: <Highlighter className="size-4" aria-hidden="true" /> },
    { id: "whiteout", label: tr("White-out"), icon: <Eraser className="size-4" aria-hidden="true" /> },
    { id: "box", label: tr("Box"), icon: <Square className="size-4" aria-hidden="true" /> },
  ];
  const kindForStyle: Exclude<Tool, "select"> | null = sel
    ? sel.kind === "text" ? "text" : sel.kind === "ink" ? "pen" : sel.kind === "rect" ? sel.style : null
    : tool === "select" ? null : tool;
  const shownFont = sel?.kind === "text" ? sel : style;
  const shownWidth = sel && (sel.kind === "ink" || sel.kind === "rect") ? sel.width : style.width;
  const shownColor = sel && "color" in sel ? sel.color : kindForStyle ? style.colors[kindForStyle] : "#000000";
  const changes = items.length;

  const hint =
    tool === "text" ? tr("Click where the text should go, then type.")
      : tool === "pen" ? tr("Draw on the page with your mouse, finger or pen.")
        : tool === "highlight" ? tr("Drag over the lines to highlight.")
          : tool === "whiteout" ? tr("Drag over what you want to hide. White-out covers it on the page; to remove it from the file for good, use a redaction tool.")
            : tool === "box" ? tr("Drag to draw a box.")
              : mode === "sign" ? tr("Press Signature to draw, type or import yours, then drag it into place.")
                : tr("Click any text of the PDF to change it, or pick a tool to add something. Drag what you add to move it; Delete removes it.");

  return (
    <div className="flex flex-col gap-4">
      <PdfSummary
        name={pdf.file.name}
        size={pdf.file.size}
        pages={pdf.pages}
        action={<Button size="sm" variant="ghost" disabled={busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setResult(null); reset(); }}>{tr("Choose another PDF")}</Button>}
      />

      <div className="sticky top-[calc(var(--tk-topbar)+0.5rem)] z-10 flex flex-col gap-2 rounded-lg border border-border bg-surface p-2 shadow-card">
        <div role="toolbar" aria-label={tr("Editing tools")} className="flex flex-wrap items-center gap-1">
          {tools.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tool === t.id}
              onClick={() => { setTool(t.id); setEditing(null); if (t.id !== "select") setSelected(null); }}
              className={clsx(
                "inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-focus",
                tool === t.id ? "bg-accent-soft text-accent" : "text-secondary hover:bg-surface-2 hover:text-text",
              )}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
          <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
          <Button size="sm" variant={mode === "sign" ? "primary" : "ghost"} icon={<Signature className="size-4" aria-hidden="true" />} onClick={() => setSignOpen(true)}>{tr("Signature")}</Button>
          <Button size="sm" variant="ghost" icon={<ImagePlus className="size-4" aria-hidden="true" />} onClick={() => imageInput.current?.click()}>{tr("Image")}</Button>
          <Button size="sm" variant="ghost" icon={<CalendarDays className="size-4" aria-hidden="true" />} onClick={addDate}>{tr("Date")}</Button>
          <input ref={imageInput} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" aria-label={tr("Add an image")} onChange={(e) => { const f = e.target.files?.[0]; if (f) void addImageFile(f); e.target.value = ""; }} />
          <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
          <span className="flex items-center">
            <IconButton size="sm" aria-label={tr("Undo")} title={tr("Undo") + " (Ctrl+Z)"} disabled={!hist.past.length} onClick={() => dispatch({ type: "undo" })}><Undo2 className="size-4" aria-hidden="true" /></IconButton>
            <IconButton size="sm" aria-label={tr("Redo")} title={tr("Redo") + " (Ctrl+Y)"} disabled={!hist.future.length} onClick={() => dispatch({ type: "redo" })}><Redo2 className="size-4" aria-hidden="true" /></IconButton>
          </span>
        </div>

        {/* Always there, so picking something doesn't push the pages down. */}
        <div className="flex min-h-12 flex-wrap items-center gap-2 border-t border-border pt-2 text-sm" aria-label={tr("Style")} role="group">
          {!kindForStyle && !sel && <span className="text-muted">{tr("Pick a tool, or click something you added, to change its style.")}</span>}
          {kindForStyle === "text" && (
            <>
              <Select aria-label={tr("Font")} className="h-8 w-auto!" value={shownFont.font} onChange={(e) => changeStyle({ font: e.target.value as FontFamily })}>
                <option value="sans">{tr("Sans serif")}</option>
                <option value="serif">{tr("Serif")}</option>
                <option value="mono">{tr("Monospace")}</option>
              </Select>
              <Select aria-label={tr("Size")} className="h-8 w-auto!" value={shownFont.size} onChange={(e) => changeStyle({ size: Number(e.target.value) })}>
                {[...new Set([...SIZES, shownFont.size])].sort((a, b) => a - b).map((s) => <option key={s} value={s}>{s.toLocaleString(intlLocale(tr.locale))} pt</option>)}
              </Select>
              <IconButton size="sm" aria-label={tr("Bold")} aria-pressed={shownFont.bold} className={shownFont.bold ? "bg-accent-soft text-accent" : ""} onClick={() => changeStyle({ bold: !shownFont.bold })}>
                <Bold className="size-4" aria-hidden="true" />
              </IconButton>
              <IconButton size="sm" aria-label={tr("Italic")} aria-pressed={!!shownFont.italic} className={shownFont.italic ? "bg-accent-soft text-accent" : ""} onClick={() => changeStyle({ italic: !shownFont.italic })}>
                <Italic className="size-4" aria-hidden="true" />
              </IconButton>
            </>
          )}
          {(kindForStyle === "pen" || kindForStyle === "box") && (
            <Select aria-label={tr("Line width")} className="h-8 w-auto!" value={shownWidth} onChange={(e) => changeStyle({ width: Number(e.target.value) })}>
              {WIDTHS.map((w) => <option key={w} value={w}>{w} pt</option>)}
            </Select>
          )}
          {kindForStyle && kindForStyle !== "whiteout" && (
            <label className="flex items-center gap-1.5 font-semibold">
              {tr("Colour")}
              <input type="color" value={shownColor} onChange={(e) => changeStyle({ color: e.target.value })} className="h-8 w-10 cursor-pointer rounded border border-border-input bg-surface p-0.5" />
            </label>
          )}
          {sel && (
            <Button size="sm" variant="ghost" className="ml-auto" icon={<Trash2 className="size-4" aria-hidden="true" />} onClick={() => remove(sel.id)}>{tr("Delete")}</Button>
          )}
        </div>
      </div>

      <p className="text-sm text-secondary" aria-live="polite">{hint}</p>
      <p id={helpId} className="sr-only">{tr("Arrow keys move it, Shift with an arrow moves it further, Delete removes it, Enter edits text.")}</p>

      <div ref={colRef} className="flex flex-col items-center gap-6 rounded-lg bg-surface-2 px-2 py-6 sm:px-6">
        {colWidth > 0 && view.sizes.map((_, page) => {
          const scale = pageWidth / view.sizes[page].width;
          const interactive = tool === "select" || tool === "text";
          return (
            <PageLayer
              key={page}
              view={view}
              index={page}
              width={pageWidth}
              tool={tool}
              draft={draft}
              onPointerDown={onPagePointerDown}
              onPointerMove={onPagePointerMove}
              onPointerUp={onPagePointerUp}
              onKeyDown={onPageKey}
              onFocus={(p) => { currentPage.current = p; }}
              lineEditing={mode === "edit" && (tool === "select" || tool === "text") && !busy}
              covers={items.filter((i): i is TextItem => i.kind === "text" && i.page === page && !!i.cover)}
              onEditLine={(p, l, sc, el) => void editLine(p, l, sc, el)}
              items={items.filter((i) => i.page === page).map((it) => (
                <ItemView
                  key={it.id}
                  item={it}
                  scale={scale}
                  selected={selected === it.id}
                  editing={editing === it.id}
                  interactive={interactive}
                  describedBy={helpId}
                  onPointerDown={(e, m) => onItemPointerDown(e, it, m)}
                  onKeyDown={(e) => onItemKey(e, it)}
                  onDoubleClick={() => { if (it.kind === "text") { dispatch({ type: "checkpoint" }); setEditing(it.id); } }}
                  onText={(text) => update(it.id, { text }, false)}
                  onEndEdit={() => endEdit(it.id)}
                />
              ))}
            />
          );
        })}
      </div>

      <div className="sticky bottom-2 z-10 flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 shadow-card">
        <div aria-live="polite">
          {error ? (
            <StatusBar tone="error">{error}</StatusBar>
          ) : result ? (
            <StatusBar tone="success">
              {tr("Done: {size}. Saved as {name}.", { size: formatBytes(result.blob.size, tr.locale), name: result.name })}
              {result.replaced > 0 && " " + tr("{n} characters aren't in the PDF's built-in fonts and were written as “?”.", { n: result.replaced })}
            </StatusBar>
          ) : (
            <StatusBar>{changes ? tr(changes === 1 ? "{n} change, not saved yet." : "{n} changes, not saved yet.", { n: changes }) : tr("Nothing added yet.")}</StatusBar>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" loading={busy} disabled={!changes || busy} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => void save()}>
            {tr("Save and download")}
          </Button>
        </div>
      </div>

      <SignatureDialog open={signOpen} onOpenChange={setSignOpen} onDone={(img) => addImage(img, 170)} />
    </div>
  );
}
