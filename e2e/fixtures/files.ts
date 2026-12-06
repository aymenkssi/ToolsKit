// Test files made on the fly. Nothing is downloaded from anywhere.
import { PDFDocument, PDFName, concatTransformationMatrix, drawObject, popGraphicsState, pushGraphicsState } from "pdf-lib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const dir = join(tmpdir(), "atelino-e2e");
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

/** A PDF with dead weight Tidy can remove: an unused 300 KB object, metadata, no object streams. */
export async function bloatedPdf(name: string) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < 3; i++) doc.addPage([200, 200]);
  doc.setTitle("Bloated");
  doc.setKeywords(["a", "b"]);
  doc.context.register(doc.context.stream(new Uint8Array(300_000).fill(65)));
  return write(name, Buffer.from(await doc.save({ useObjectStreams: false })));
}

/** A one-page PDF holding a large uncompressed photo-like image, so Squeeze has work to do. */
export async function photoPdf(name: string) {
  const doc = await PDFDocument.create();
  const w = 700, h = 700;
  const data = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      data[i] = (x * 255) / w;
      data[i + 1] = (y * 255) / h;
      data[i + 2] = ((x + y) * 7) % 255;
    }
  const img = doc.context.register(
    doc.context.stream(data, { Type: "XObject", Subtype: "Image", Width: w, Height: h, ColorSpace: "DeviceRGB", BitsPerComponent: 8 }),
  );
  const page = doc.addPage([595, 842]);
  page.node.setXObject(PDFName.of("Im0"), img);
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(595, 0, 0, 842, 0, 0), drawObject("Im0"), popGraphicsState());
  return write(name, Buffer.from(await doc.save()));
}

// 8×4 JPEG with an ICC colour profile (made with a browser canvas).
const JPEG =
  "/9j/4AAQSkZJRgABAQAAAQABAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADb/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAAEAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAYEAEAAwEAAAAAAAAAAAAAAAAABkSCwv/EABUBAQEAAAAAAAAAAAAAAAAAAAUI/8QAHBEAAAYDAAAAAAAAAAAAAAAAAAIEBjaCB7Kz/9oADAMBAAIRAxEAPwCDTWnvkBQ+Poylv0OG3xIVNNCj/9k=";

/** Builds a little-endian EXIF block with a camera make, an orientation and (optionally) a GPS pointer. */
export function exifBlock({ make = "TestCam", orientation = 1, gps = true } = {}) {
  const entries: [number, number, number, number | Buffer][] = [
    [0x010f, 2, make.length + 1, Buffer.from(make + "\0")],
    [0x0112, 3, 1, orientation],
  ];
  if (gps) entries.push([0x8825, 4, 1, 0]);
  const ifdSize = 2 + entries.length * 12 + 4;
  const extra: Buffer[] = [];
  let extraAt = 8 + ifdSize;
  const ifd = Buffer.alloc(ifdSize);
  ifd.writeUInt16LE(entries.length, 0);
  entries.forEach(([tag, type, count, value], i) => {
    const o = 2 + i * 12;
    ifd.writeUInt16LE(tag, o);
    ifd.writeUInt16LE(type, o + 2);
    ifd.writeUInt32LE(count, o + 4);
    if (Buffer.isBuffer(value)) {
      if (value.length <= 4) value.copy(ifd, o + 8);
      else {
        ifd.writeUInt32LE(extraAt, o + 8);
        extra.push(value);
        extraAt += value.length;
      }
    } else if (type === 3) ifd.writeUInt16LE(value, o + 8);
    else ifd.writeUInt32LE(tag === 0x8825 ? extraAt : value, o + 8);
  });
  const gpsIfd = gps ? Buffer.from([0, 0, 0, 0, 0, 0]) : Buffer.alloc(0); // empty GPS directory
  return Buffer.concat([Buffer.from("II*\0"), Buffer.from([8, 0, 0, 0]), ifd, ...extra, gpsIfd]);
}

/** A JPEG carrying EXIF (camera, GPS) and a comment, like a phone photo. */
export function jpegWithExif(name: string, opts: { orientation?: number; gps?: boolean } = {}) {
  const jpeg = Buffer.from(JPEG, "base64");
  const exif = Buffer.concat([Buffer.from("Exif\0\0"), exifBlock(opts)]);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), u16be(exif.length + 2), exif]);
  const comment = Buffer.from("taken at home");
  const com = Buffer.concat([Buffer.from([0xff, 0xfe]), u16be(comment.length + 2), comment]);
  return write(name, Buffer.concat([jpeg.subarray(0, 2), app1, com, jpeg.subarray(2)]));
}

const u16be = (n: number) => Buffer.from([n >> 8, n & 0xff]);

/** A 1×1 GIF. */
export function gif(name: string) {
  return write(name, Buffer.from("R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==", "base64"));
}

function write(name: string, buf: Buffer) {
  const p = join(dir, name);
  writeFileSync(p, buf);
  return p;
}

const xml = (s: string) => new TextEncoder().encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${s}`);

/** A small Word document: a title, a paragraph and a two-row table. */
export async function docx(name: string) {
  const { zipSync } = await import("fflate");
  const w = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const p = (t: string, bold = false) => `<w:p><w:r>${bold ? "<w:rPr><w:b/></w:rPr>" : ""}<w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
  const cell = (t: string) => `<w:tc><w:tcPr><w:tcW w:w="3000" w:type="dxa"/></w:tcPr>${p(t)}</w:tc>`;
  const body = `${p("Quarterly letter", true)}${p("Sales grew in every region this quarter.")}<w:tbl><w:tblPr><w:tblW w:w="6000" w:type="dxa"/></w:tblPr><w:tr>${cell("Region")}${cell("Sales")}</w:tr><w:tr>${cell("North")}${cell("1200")}</w:tr></w:tbl><w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>`;
  const zip = zipSync({
    "[Content_Types].xml": xml('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    "_rels/.rels": xml('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    "word/_rels/document.xml.rels": xml('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>'),
    "word/document.xml": xml(`<w:document ${w}><w:body>${body}</w:body></w:document>`),
  });
  return write(name, Buffer.from(zip));
}

/** A small Excel workbook with two sheets. */
export async function xlsx(name: string) {
  const { zipSync } = await import("fflate");
  const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const strings = ["Product", "Price", "Pens", "Paper", "Notes"];
  const s = (r: string, i: number) => `<c r="${r}" t="s"><v>${i}</v></c>`;
  const n = (r: string, v: number) => `<c r="${r}"><v>${v}</v></c>`;
  const sheet = (rows: string) => xml(`<worksheet ${ns}><sheetData>${rows}</sheetData></worksheet>`);
  const zip = zipSync({
    "[Content_Types].xml": xml('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>'),
    "_rels/.rels": xml('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    "xl/workbook.xml": xml(`<workbook ${ns}><sheets><sheet name="Prices" sheetId="1" r:id="rId1"/><sheet name="Notes" sheetId="2" r:id="rId2"/></sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": xml('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>'),
    "xl/sharedStrings.xml": xml(`<sst ${ns} count="${strings.length}" uniqueCount="${strings.length}">${strings.map((t) => `<si><t>${t}</t></si>`).join("")}</sst>`),
    "xl/worksheets/sheet1.xml": sheet(`<row r="1">${s("A1", 0)}${s("B1", 1)}</row><row r="2">${s("A2", 2)}${n("B2", 2.5)}</row><row r="3">${s("A3", 3)}${n("B3", 4200)}</row>`),
    "xl/worksheets/sheet2.xml": sheet(`<row r="1">${s("A1", 4)}</row>`),
  });
  return write(name, Buffer.from(zip));
}
