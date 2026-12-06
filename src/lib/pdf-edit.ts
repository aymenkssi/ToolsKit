// Shapes the PDF editor puts on pages, shared by the editor screen and the PDF worker.
// Coordinates are in PDF points, measured from the top-left corner of the page as it
// is shown (after its rotation), with y going down, the same way as on screen.

export type FontFamily = "sans" | "serif" | "mono";

export type TextItem = { kind: "text"; id: string; page: number; x: number; y: number; text: string; size: number; color: string; font: FontFamily; bold: boolean };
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
