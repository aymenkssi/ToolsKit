"use client";

// Draws PDF pages to images with pdf.js, for Compress PDF's strong mode.
// pdf.js parses in its own worker; its fonts and decoders come from /vendor/pdfjs/,
// copied from node_modules at build time, so nothing loads from another site.

type PdfJs = typeof import("pdfjs-dist");
let lib: Promise<PdfJs> | null = null;

/** Loads pdf.js and starts its worker. Call on mount so it is ready offline. */
export function loadPdfJs() {
  lib ??= import("pdfjs-dist").then((m) => {
    m.GlobalWorkerOptions.workerPort ??= new Worker(new URL("../workers/pdfjs.worker.ts", import.meta.url), { type: "module" });
    return m;
  });
  return lib;
}

export type PageImage = { jpeg: Uint8Array; width: number; height: number };
const ASSETS = "/vendor/pdfjs/";

/** pdf.js settings: every font, colour profile and decoder comes from our own origin. */
export function docParams(bytes: ArrayBuffer | Uint8Array) {
  return {
    data: bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes),
    cMapUrl: ASSETS + "cmaps/",
    cMapPacked: true,
    standardFontDataUrl: ASSETS + "standard_fonts/",
    wasmUrl: ASSETS + "wasm/",
    iccUrl: ASSETS + "iccs/",
    disableWorkerRendering: true,
  };
}

export async function rasterize(
  bytes: ArrayBuffer,
  { dpi, quality }: { dpi: number; quality: number },
  { onProgress, signal }: { onProgress?: (p: number) => void; signal?: AbortSignal } = {},
): Promise<PageImage[]> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument(docParams(bytes));
  const doc = await task.promise;
  const canvas = document.createElement("canvas");
  const out: PageImage[] = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      if (signal?.aborted) throw new DOMException("Stopped", "AbortError");
      const page = await doc.getPage(n);
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: dpi / 72 });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport, background: "white" }).promise;
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
      if (!blob) throw new Error("Your browser couldn't save a page as an image.");
      out.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: size.width, height: size.height });
      page.cleanup();
      onProgress?.(n / doc.numPages);
    }
  } finally {
    canvas.width = canvas.height = 0;
    await task.destroy();
  }
  return out;
}
