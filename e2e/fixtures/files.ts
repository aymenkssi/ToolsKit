// Test files made on the fly. Nothing is downloaded from anywhere.
import { PDFDocument } from "pdf-lib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const dir = join(tmpdir(), "toolskit-e2e");
mkdirSync(dir, { recursive: true });

export async function pdf(name: string, pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([200, 200]);
  return write(name, Buffer.from(await doc.save()));
}

/** A real PDF whose trailer says it is encrypted, so readers refuse it. */
export async function encryptedPdf(name: string) {
  const doc = await PDFDocument.create();
  doc.addPage();
  let s = Buffer.from(await doc.save({ useObjectStreams: false })).toString("latin1");
  // A minimal Standard security handler dictionary, referenced from the trailer.
  s = s
    .replace(/xref/, "99 0 obj\n<< /Filter /Standard /V 1 /R 2 /O <00> /U <00> /P -4 >>\nendobj\nxref")
    .replace(/trailer\s*<</, "trailer\n<<\n/Encrypt 99 0 R\n");
  return write(name, Buffer.from(s, "latin1"));
}

export function raw(name: string, content: string | Buffer) {
  return write(name, typeof content === "string" ? Buffer.from(content) : content);
}

/** A tiny valid PNG (1×1). */
export function png(name: string) {
  return write(name, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
}

function write(name: string, buf: Buffer) {
  const p = join(dir, name);
  writeFileSync(p, buf);
  return p;
}
