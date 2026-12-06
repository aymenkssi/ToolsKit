/// <reference lib="webworker" />
// PDF work off the main thread: inspect, merge, and make sample files.
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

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
  out.setProducer("ToolsKit");
  out.setCreator("ToolsKit Merge PDF");
  const bytes = await out.save();
  return { bytes, pages: out.getPageCount() };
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
    page.drawText("A sample file made in your browser by ToolsKit.", { x: 48, y: 650, size: 12, font: body, color: rgb(0.35, 0.38, 0.37) });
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
