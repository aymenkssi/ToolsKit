"use client";

// Reading text in pictures (OCR) with Tesseract, served from our own origin:
// its worker, engine and language data are copied to /vendor/tesseract/ at build time.
import type { Worker as TWorker } from "tesseract.js";
import type { OcrWord } from "./pdf-edit";

export type OcrLang = "fra" | "eng" | "fra+eng";
export type OcrPage = { text: string; confidence: number; words: OcrWord[] };

const BASE = "/vendor/tesseract/";

/** Starts a Tesseract worker for the languages. Progress goes from 0 to 1 while it reads a picture. */
export async function createOcr(lang: OcrLang, onProgress?: (p: number) => void) {
  const { createWorker, OEM } = await import("tesseract.js");
  const worker: TWorker = await createWorker(lang.split("+"), OEM.LSTM_ONLY, {
    workerPath: BASE + "worker.min.js",
    corePath: BASE + "core/",
    langPath: BASE + "lang",
    workerBlobURL: false,
    gzip: true,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress?.(m.progress);
    },
  });

  /** Reads one picture. Word boxes are in the picture's pixels. */
  async function read(image: HTMLCanvasElement | Blob | File): Promise<OcrPage> {
    const { data } = await worker.recognize(image, {}, { text: true, blocks: true });
    const words: OcrWord[] = [];
    for (const block of data.blocks ?? []) {
      for (const para of block.paragraphs) {
        for (const line of para.lines) {
          // The line's baseline, where it has one, keeps the words of a line level.
          const base = line.baseline ? Math.max(line.baseline.y0, line.baseline.y1) : line.bbox.y1;
          const size = Math.max(4, (base - line.bbox.y0) / 0.75);
          for (const w of line.words) {
            const text = w.text.trim();
            if (!text || w.confidence < 20) continue;
            words.push({ text, x: w.bbox.x0, w: w.bbox.x1 - w.bbox.x0, baseline: base, size });
          }
        }
      }
    }
    return { text: data.text.replace(/\n{3,}/g, "\n\n").trim(), confidence: data.confidence, words };
  }

  return { read, stop: () => worker.terminate() };
}

/**
 * Reads one line of text at a time, for checking whether a place in a photo is written text
 * (a watermark, a date) or just detail. English letters and digits cover the marks people add.
 */
export async function createLineReader() {
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  const worker: TWorker = await createWorker(["eng"], OEM.LSTM_ONLY, {
    workerPath: BASE + "worker.min.js",
    corePath: BASE + "core/",
    langPath: BASE + "lang",
    workerBlobURL: false,
    gzip: true,
  });
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE });
  async function read(image: HTMLCanvasElement) {
    const { data } = await worker.recognize(image, {}, { blocks: true });
    return (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words.map((w) => ({ text: w.text, confidence: w.confidence })))));
  }
  return { read, stop: () => worker.terminate() };
}

/** A made-up scanned page: dark text on slightly grey paper, as a JPEG. For the "try a sample" buttons. */
export async function scanSample(lines: string[], width = 1240, height = 1754): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const g = c.getContext("2d")!;
  // Paper and ink of the pretend scan: document colours, not interface colours.
  g.fillStyle = "#f4f3ef";
  g.fillRect(0, 0, width, height);
  g.fillStyle = "#1d1d1f";
  g.textBaseline = "alphabetic";
  let y = 160;
  lines.forEach((line, i) => {
    const size = i === 0 ? 56 : 36;
    g.font = `${i === 0 ? 700 : 400} ${size}px Georgia, 'Times New Roman', serif`;
    g.fillText(line, 120, y);
    y += i === 0 ? 110 : 62;
  });
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
  c.width = c.height = 0;
  if (!blob) throw new Error("Your browser couldn't make the sample.");
  return blob;
}
