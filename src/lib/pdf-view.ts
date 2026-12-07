"use client";

// Opens a PDF with pdf.js to show its pages, draw them as images or read their text.
import type { PDFDocumentProxy } from "pdfjs-dist";
import { docParams, loadPdfJs } from "./pdf-raster";
import { textLines, type RawText, type TextLine } from "./pdf-edit";

export type ViewDoc = { doc: PDFDocumentProxy; sizes: { width: number; height: number }[]; destroy: () => Promise<void> };

/** Opens a PDF and reads the size of every page as shown (after rotation), in points. */
export async function openView(bytes: ArrayBuffer | Uint8Array): Promise<ViewDoc> {
  const pdfjs = await loadPdfJs();
  // pdf.js takes ownership of the buffer it is given: hand it a copy.
  // Font names are kept so the editor can tell bold and italic text apart.
  const task = pdfjs.getDocument({ ...docParams(new Uint8Array(bytes).slice()), fontExtraProperties: true });
  const doc = await task.promise;
  const sizes: { width: number; height: number }[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const v = page.getViewport({ scale: 1 });
    sizes.push({ width: v.width, height: v.height });
  }
  return { doc, sizes, destroy: () => task.destroy() };
}

/** Draws one page (0-based) on a canvas, sharp on high-density screens. Returns a cancel function. */
export function drawPage(doc: PDFDocumentProxy, index: number, canvas: HTMLCanvasElement, cssWidth: number, onDone?: () => void) {
  let task: { cancel: () => void; promise: Promise<void> } | null = null;
  let stopped = false;
  void doc.getPage(index + 1).then((page) => {
    if (stopped) return;
    const base = page.getViewport({ scale: 1 });
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const viewport = page.getViewport({ scale: (cssWidth / base.width) * ratio });
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    task = page.render({ canvas, viewport, background: "white" });
    task.promise.then(() => onDone?.(), () => {});
  });
  return () => {
    stopped = true;
    task?.cancel();
  };
}

/** Renders pages to image files. */
export async function pagesToImages(
  bytes: ArrayBuffer,
  pages: number[],
  { dpi, type, quality }: { dpi: number; type: "image/jpeg" | "image/png"; quality: number },
  { onProgress, signal }: { onProgress?: (p: number) => void; signal?: AbortSignal } = {},
) {
  const { doc, destroy } = await openView(bytes);
  const canvas = document.createElement("canvas");
  const out: { index: number; blob: Blob }[] = [];
  try {
    for (let i = 0; i < pages.length; i++) {
      if (signal?.aborted) throw new DOMException("Stopped", "AbortError");
      const page = await doc.getPage(pages[i] + 1);
      const viewport = page.getViewport({ scale: dpi / 72 });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport, background: "white" }).promise;
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality));
      if (!blob) throw new Error("Your browser couldn't save a page as an image.");
      out.push({ index: pages[i], blob });
      page.cleanup();
      onProgress?.((i + 1) / pages.length);
    }
  } finally {
    canvas.width = canvas.height = 0;
    await destroy();
  }
  return out;
}

/** The text of every page, in reading order as pdf.js finds it. */
export async function extractText(bytes: ArrayBuffer, onProgress?: (p: number) => void) {
  const { doc, destroy } = await openView(bytes);
  const pages: string[] = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      let text = "";
      for (const item of content.items) {
        if (!("str" in item)) continue;
        text += item.str;
        if (item.hasEOL) text += "\n";
      }
      pages.push(text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim());
      page.cleanup();
      onProgress?.(n / doc.numPages);
    }
  } finally {
    await destroy();
  }
  return pages;
}

/** The lines of text on one page (0-based), placed as the page is shown at scale 1. */
export async function pageLines(doc: PDFDocumentProxy, index: number): Promise<TextLine[]> {
  const page = await doc.getPage(index + 1);
  const content = await page.getTextContent();
  const runs = content.items.filter((i): i is typeof i & RawText => "str" in i);
  const families = Object.fromEntries(Object.entries(content.styles).map(([k, v]) => [k, v.fontFamily]));
  return textLines(runs, page.getViewport({ scale: 1 }).transform, families);
}

/** Whether a font of the page is bold or italic, from its flags and its real name ("ABCDEF+Arial-BoldItalicMT"). */
export async function fontStyle(doc: PDFDocumentProxy, index: number, fontName: string) {
  const fromName = (name: string) => ({
    bold: /bold|black|heavy|semibold|demibold|extrabold|[-,]bd\b/i.test(name),
    italic: /italic|oblique|[-,]it\b/i.test(name),
  });
  try {
    const page = await doc.getPage(index + 1);
    if (!page.commonObjs.has(fontName)) return fromName(fontName);
    const font = page.commonObjs.get(fontName) as { bold?: boolean; black?: boolean; italic?: boolean; name?: string };
    const named = fromName(font.name ?? "");
    return { bold: !!(font.bold || font.black) || named.bold, italic: !!font.italic || named.italic };
  } catch {
    return { bold: false, italic: false };
  }
}
