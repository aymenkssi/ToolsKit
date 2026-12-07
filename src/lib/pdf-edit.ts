// Shapes the PDF editor puts on pages, shared by the editor screen and the PDF worker.
// Coordinates are in PDF points, measured from the top-left corner of the page as it
// is shown (after its rotation), with y going down, the same way as on screen.

export type FontFamily = "sans" | "serif" | "mono";

/** What hides a line of the PDF's own text when it is being replaced: a box in the page's background colour. */
/**
 * The line a retyped text replaces: its words and how wide they were. The stand-in font is
 * squeezed or stretched by the same ratio, so the line keeps its place and its width.
 */
export type Fit = { text: string; w: number };
/** How much to stretch the stand-in font so `fit.text` is as wide as it was; 1 when there is nothing to match. */
export function fitRatio(fit: Fit | undefined, natural: (text: string) => number) {
  if (!fit) return 1;
  const n = natural(fit.text);
  if (!(n > 0) || !(fit.w > 0)) return 1;
  const r = fit.w / n;
  return r > 0.5 && r < 2 ? Math.round(r * 1000) / 1000 : 1;
}
export type Cover = { x: number; y: number; w: number; h: number; color: string; key: string };
export type TextItem = { kind: "text"; id: string; page: number; x: number; y: number; text: string; size: number; color: string; font: FontFamily; bold: boolean; italic?: boolean; cover?: Cover; fit?: Fit };
export type RectStyle = "highlight" | "whiteout" | "box";
export type RectItem = { kind: "rect"; id: string; page: number; x: number; y: number; w: number; h: number; style: RectStyle; color: string; width: number };
export type InkItem = { kind: "ink"; id: string; page: number; points: [number, number][]; color: string; width: number };
export type ImageItem = { kind: "image"; id: string; page: number; x: number; y: number; w: number; h: number; mime: "image/png" | "image/jpeg"; bytes: Uint8Array; url: string };

export type EditItem = TextItem | RectItem | InkItem | ImageItem;

/** Where the first baseline sits under the top of a text box, as a share of the font size (CSS line-height 1.2). */
export const BASELINE: Record<FontFamily, number> = { sans: 0.947, serif: 0.94, mono: 0.866 };
export const LINE_HEIGHT = 1.2;

/** Bounding box of an item in page points, for selection and keyboard moves. */
export function bounds(it: EditItem, measure?: { w: number; h: number }) {
  if (it.kind === "ink") {
    const xs = it.points.map((p) => p[0]);
    const ys = it.points.map((p) => p[1]);
    const pad = it.width / 2;
    return { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + it.width, h: Math.max(...ys) - Math.min(...ys) + it.width };
  }
  if (it.kind === "text") return { x: it.x, y: it.y, w: measure?.w ?? it.size * 4, h: measure?.h ?? it.size * LINE_HEIGHT };
  return { x: it.x, y: it.y, w: it.w, h: it.h };
}

/** Moves an item by dx, dy points. */
export function moveItem<T extends EditItem>(it: T, dx: number, dy: number): T {
  if (it.kind === "ink") return { ...it, points: it.points.map(([x, y]) => [x + dx, y + dy] as [number, number]) };
  return { ...it, x: (it as { x: number }).x + dx, y: (it as { y: number }).y + dy };
}

/** "#rrggbb" to 0..1 channels. */
export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const n = m ? parseInt(m[1], 16) : 0;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** The page frame: maps "as shown" coordinates (origin bottom-left, y up) to the page's own user space. */
export type Frame = { width: number; height: number; matrix: [number, number, number, number, number, number] };

export function frameFor(box: { x: number; y: number; width: number; height: number }, rotation: number): Frame {
  const r = (((Math.round(rotation / 90) * 90) % 360) + 360) % 360;
  const { x, y, width: w, height: h } = box;
  if (r === 90) return { width: h, height: w, matrix: [0, 1, -1, 0, x + w, y] };
  if (r === 180) return { width: w, height: h, matrix: [-1, 0, 0, -1, x + w, y + h] };
  if (r === 270) return { width: h, height: w, matrix: [0, -1, 1, 0, x, y + h] };
  return { width: w, height: h, matrix: [1, 0, 0, 1, x, y] };
}

/** Page numbers: where they go and how they read. */
export type NumberPosition = "bottom-center" | "bottom-right" | "bottom-left" | "top-center" | "top-right" | "top-left";
export type NumbersIn = { bytes: ArrayBuffer; template: string; start: number; position: NumberPosition; size: number; skipFirst: boolean; margin: number };

export type WatermarkIn = { bytes: ArrayBuffer; text: string; size: number; color: string; opacity: number; angle: number };

export type PageSize = "fit" | "a4" | "letter";
export type ImagesIn = { images: { bytes: Uint8Array; mime: "image/png" | "image/jpeg"; width: number; height: number }[]; size: PageSize; orientation: "auto" | "portrait" | "landscape"; margin: number };

export type OrganizeIn = { bytes: ArrayBuffer; pages: { index: number; rotate: number }[] };

/** Fills {n} and {total} in a page-number template. */
export function pageLabel(template: string, n: number, total: number) {
  return template.replace(/\{n\}/g, String(n)).replace(/\{total\}/g, String(total));
}

/** Text position for a page number, in "as shown" points with y up. */
export function numberAnchor(pos: NumberPosition, page: { width: number; height: number }, textWidth: number, size: number, margin: number) {
  const [v, hz] = pos.split("-") as ["top" | "bottom", "left" | "center" | "right"];
  const x = hz === "left" ? margin : hz === "right" ? page.width - margin - textWidth : (page.width - textWidth) / 2;
  const y = v === "bottom" ? margin : page.height - margin - size * 0.72;
  return { x, y };
}

// ---------- The PDF's own text, line by line ----------

type Matrix = [number, number, number, number, number, number];
/** One run of text as pdf.js reports it (getTextContent). */
export type RawText = { str: string; transform: number[]; width: number; fontName: string };
/** A line of the page's own text, in "as shown" points (top-left origin, y down). */
export type TextLine = { key: string; text: string; x: number; top: number; w: number; h: number; baseline: number; size: number; font: FontFamily; fontName: string };

const mul = (a: number[], b: number[]): Matrix => [
  a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
];

const FAMILY: Record<string, FontFamily> = { serif: "serif", monospace: "mono" };
/** How far glyphs reach above and below the baseline, as a share of the font size. */
const ASCENT = 0.9;
const DESCENT = 0.25;

/**
 * Groups pdf.js text runs into lines a person would click on. Runs on the same baseline
 * with the same size and font join up while the gap between them stays under about one letter
 * width; a wider gap (a table column, a second column) starts a new line. Only text that
 * reads left to right as shown is kept: rotated or vertical text can't be retyped here.
 */
export function textLines(runs: RawText[], viewport: number[], families: Record<string, string | undefined> = {}): TextLine[] {
  type Open = TextLine & { right: number };
  const lines: Open[] = [];
  const placed = runs
    .map((r) => ({ r, m: mul(viewport, r.transform) }))
    .filter(({ r, m }) => {
      const size = Math.hypot(m[2], m[3]);
      return r.str.length > 0 && size > 1 && Math.abs(m[1]) < size * 0.05 && Math.abs(m[2]) < size * 0.05 && m[0] > 0;
    })
    .sort((a, b) => a.m[4] - b.m[4]);

  for (const { r, m } of placed) {
    const size = Math.hypot(m[2], m[3]);
    const full = Math.max(0, r.width);
    // Spaces at either end of a run take room but draw nothing: measure from the first letter to the last.
    const per = r.str.length ? full / r.str.length : 0;
    const lead = r.str.length - r.str.trimStart().length;
    const trail = r.str.trim() ? r.str.length - r.str.trimEnd().length : 0;
    const x = m[4] + per * lead;
    const baseline = m[5];
    const w = Math.max(0, full - per * (lead + trail));
    const line = lines.find(
      // Same baseline, size and font: a change of font (bold or italic words in a sentence)
      // starts a new piece, so each piece keeps its own style when it is retyped.
      (l) => l.fontName === r.fontName && Math.abs(l.baseline - baseline) < l.size * 0.3 && Math.abs(l.size - size) < l.size * 0.25 && x - l.right < l.size && x - l.right > -l.size * 0.5,
    );
    if (line) {
      const gap = x - line.right;
      if (gap > line.size * 0.12 && !line.text.endsWith(" ") && !r.str.startsWith(" ")) line.text += " ";
      line.text += r.str;
      line.right = Math.max(line.right, x + w);
      line.w = line.right - line.x;
      continue;
    }
    if (!r.str.trim()) continue;
    lines.push({
      key: "", text: r.str, x, right: x + w, w, baseline, size,
      top: baseline - size * ASCENT, h: size * (ASCENT + DESCENT),
      font: FAMILY[families[r.fontName] ?? ""] ?? "sans", fontName: r.fontName,
    });
  }
  return lines
    .map((l): TextLine => ({ key: "", text: l.text.replace(/\s+/g, " ").trim(), x: l.x, top: l.top, w: l.w, h: l.h, baseline: l.baseline, size: l.size, font: l.font, fontName: l.fontName }))
    .filter((l) => l.text)
    .sort((a, b) => a.top - b.top || a.x - b.x)
    .map((l, i) => ({ ...l, key: `${i}:${Math.round(l.x)}:${Math.round(l.baseline)}` }));
}

/** The editable text that replaces a line, sitting on the same baseline, over a cover that hides the original. */
export function replaceLine(line: TextLine, page: number, id: string, look: { color: string; background: string; bold: boolean; italic: boolean }): TextItem {
  const size = Math.round(line.size * 10) / 10;
  const pad = Math.max(0.5, size * 0.06);
  return {
    kind: "text", id, page, text: line.text, size, color: look.color, font: line.font, bold: look.bold, italic: look.italic,
    fit: { text: line.text, w: line.w },
    x: line.x, y: line.baseline - size * BASELINE[line.font],
    cover: { x: line.x - pad, y: line.top - pad, w: line.w + pad * 2, h: line.h + pad * 2, color: look.background, key: line.key },
  };
}

// ---------- A hidden text layer from OCR ----------

/** A word found by OCR: left edge, width, baseline and font size, in the picture's units. */
export type OcrWord = { text: string; x: number; w: number; baseline: number; size: number };
/** The words of one page, with how many picture units make one point. */
export type TextLayerPage = { index: number; scale: number; words: OcrWord[] };
