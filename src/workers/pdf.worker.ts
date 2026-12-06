/// <reference lib="webworker" />
// PDF work off the main thread: inspect, merge, split, compress, and make sample files.
import { PDFDocument, PDFName, StandardFonts, rgb } from "pdf-lib";
import { zipSync } from "fflate";
import { addNumbers, addTextLayer, applyEdits, imagesToPdf, organize, watermark } from "@/lib/pdf-ops";
import type { EditItem, ImagesIn, NumbersIn, OrganizeIn, TextLayerPage, WatermarkIn } from "@/lib/pdf-edit";

type Msg = { id: number; type: string; payload: unknown };

const post = (m: unknown, transfer: Transferable[] = []) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m, transfer);

function classify(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  if (/encrypt/i.test(msg)) return { code: "encrypted", message: "This PDF is password-protected. Remove the password first." };
  return { code: "corrupt", message: "This file couldn't be read as a PDF. It may be damaged." };
}

async function load(bytes: ArrayBuffer) {
  // pdf-lib refuses encrypted files by default, which is what we want.
  return PDFDocument.load(bytes, { updateMetadata: false });
}

async function inspect(bytes: ArrayBuffer) {
  const doc = await load(bytes);
  return { pages: doc.getPageCount() };
}

async function merge(id: number, files: ArrayBuffer[]) {
  const out = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    let src: PDFDocument;
    try {
      src = await load(files[i]);
    } catch (e) {
      throw { ...classify(e), index: i };
    }
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((p) => out.addPage(p));
    post({ id, progress: (i + 1) / (files.length + 1) });
  }
  out.setProducer("Atelino");
  out.setCreator("Atelino Merge PDF");
  const bytes = await out.save();
  return { bytes, pages: out.getPageCount() };
}

/** Copies the pages into a fresh file: drops unused objects, metadata and old revisions, packs objects into streams. */
async function compactCopy(bytes: ArrayBuffer) {
  const src = await load(bytes);
  const out = await PDFDocument.create({ updateMetadata: false });
  const pages = await out.copyPages(src, src.getPageIndices());
  pages.forEach((p) => out.addPage(p));
  out.catalog.delete(PDFName.of("Metadata"));
  const title = src.getTitle();
  if (title) out.setTitle(title);
  out.setProducer("Atelino");
  return { out, pages: out.getPageCount() };
}

async function compressLight(bytes: ArrayBuffer) {
  const { out, pages } = await compactCopy(bytes);
  return { bytes: await out.save({ useObjectStreams: true }), pages };
}

type PageImage = { jpeg: Uint8Array; width: number; height: number };

/** Builds a PDF with one JPEG per page, each page at its original size in points. */
async function assemble(id: number, images: PageImage[]) {
  const out = await PDFDocument.create();
  for (let i = 0; i < images.length; i++) {
    const img = await out.embedJpg(images[i].jpeg);
    const page = out.addPage([images[i].width, images[i].height]);
    page.drawImage(img, { x: 0, y: 0, width: images[i].width, height: images[i].height });
    post({ id, progress: (i + 1) / images.length });
  }
  out.setProducer("Atelino");
  return { bytes: await out.save({ useObjectStreams: true }), pages: images.length };
}

type SplitIn = { bytes: ArrayBuffer; groups: number[][]; base: string };

/** One PDF per group of page indexes. Several files come back as a single zip. */
async function split(id: number, { bytes, groups, base }: SplitIn) {
  const src = await load(bytes);
  const files: Record<string, Uint8Array> = {};
  for (let g = 0; g < groups.length; g++) {
    const out = await PDFDocument.create();
    const pages = await out.copyPages(src, groups[g]);
    pages.forEach((p) => out.addPage(p));
    out.setProducer("Atelino");
    const first = groups[g][0] + 1;
    const last = groups[g][groups[g].length - 1] + 1;
    const label = first === last ? `page-${first}` : `pages-${first}-${last}`;
    let name = `${base}-${label}.pdf`;
    for (let n = 2; files[name]; n++) name = `${base}-${label}-${n}.pdf`;
    files[name] = await out.save();
    post({ id, progress: (g + 1) / (groups.length + 1) });
  }
  const names = Object.keys(files);
  if (names.length === 1) return { name: names[0], bytes: files[names[0]], count: 1 };
  // PDFs are already compressed inside: store them in the zip without recompressing.
  return { name: `${base}-split.zip`, bytes: zipSync(files, { level: 0 }), count: names.length };
}

async function sample(n: number, title: string) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const body = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= n; i++) {
    const page = doc.addPage([595, 842]);
    page.drawRectangle({ x: 0, y: 742, width: 595, height: 100, color: rgb(0.055, 0.42, 0.36) });
    page.drawText(title, { x: 48, y: 780, size: 28, font, color: rgb(1, 1, 1) });
    page.drawText(`Page ${i} of ${n}`, { x: 48, y: 680, size: 18, font: body, color: rgb(0.1, 0.1, 0.1) });
    page.drawText("A sample file made in your browser by Atelino.", { x: 48, y: 650, size: 12, font: body, color: rgb(0.35, 0.38, 0.37) });
  }
  return doc.save();
}

self.onmessage = async (e: MessageEvent<Msg>) => {
  const { id, type, payload } = e.data;
  try {
    if (type === "inspect") post({ id, result: await inspect(payload as ArrayBuffer) });
    else if (type === "merge") {
      const r = await merge(id, payload as ArrayBuffer[]);
      post({ id, result: r }, [r.bytes.buffer]);
    } else if (type === "compress-light") {
      const r = await compressLight(payload as ArrayBuffer);
      post({ id, result: r }, [r.bytes.buffer]);
    } else if (type === "assemble") {
      const r = await assemble(id, payload as PageImage[]);
      post({ id, result: r }, [r.bytes.buffer]);
    } else if (type === "split") {
      const r = await split(id, payload as SplitIn);
      post({ id, result: r }, [r.bytes.buffer]);
    } else if (type === "edit") {
      const { bytes, items } = payload as { bytes: ArrayBuffer; items: EditItem[] };
      const r = await applyEdits(bytes, items);
      post({ id, result: r }, [r.bytes.buffer]);
    } else if (type === "organize") {
      const r = await organize(payload as OrganizeIn);
      post({ id, result: r }, [r.bytes.buffer]);
    } else if (type === "numbers") {
      const r = await addNumbers(payload as NumbersIn);
      post({ id, result: r }, [r.bytes.buffer]);
    } else if (type === "watermark") {
      const r = await watermark(payload as WatermarkIn);
      post({ id, result: r }, [r.bytes.buffer]);
    } else if (type === "textlayer") {
      const { bytes, pages } = payload as { bytes: ArrayBuffer; pages: TextLayerPage[] };
      const r = await addTextLayer(bytes, pages);
      post({ id, result: r }, [r.bytes.buffer]);
    } else if (type === "images") {
      const r = await imagesToPdf(payload as ImagesIn, (p) => post({ id, progress: p }));
      post({ id, result: r }, [r.bytes.buffer]);
    } else if (type === "sample") {
      const { pages, title } = payload as { pages: number; title: string };
      const bytes = await sample(pages, title);
      post({ id, result: bytes }, [bytes.buffer]);
    } else post({ id, error: { code: "unsupported", message: `Unknown task ${type}` } });
  } catch (err) {
    const known = err && typeof err === "object" && "code" in err ? err : classify(err);
    post({ id, error: known });
  }
};
