// PDF changes made with pdf-lib: run inside the PDF worker, and in unit tests under Node.
import {
  BlendMode, LineCapStyle, PDFDocument, StandardFonts, TextRenderingMode, beginText, concatTransformationMatrix, degrees, endText,
  popGraphicsState, pushGraphicsState, rgb, setCharacterSqueeze, setFillingRgbColor, setFontAndSize, setTextMatrix, setTextRenderingMode, showText,
  type PDFFont, type PDFPage,
} from "pdf-lib";
import {
  BASELINE, LINE_HEIGHT, fitRatio, frameFor, hexToRgb, numberAnchor, pageLabel,
  type EditItem, type FontFamily, type ImagesIn, type NumbersIn, type OrganizeIn, type TextLayerPage, type WatermarkIn,
} from "./pdf-edit";

/** Marks English messages for the French dictionary (same as msg() in lib/i18n, without loading it in the worker). */
const msg = <S extends string>(s: S) => s;

const color = (hex: string) => rgb(...hexToRgb(hex));

async function load(bytes: ArrayBuffer | Uint8Array) {
  return PDFDocument.load(bytes, { updateMetadata: false });
}

function frameOf(page: PDFPage) {
  return frameFor(page.getCropBox(), page.getRotation().angle);
}

/** Draws in the page "as shown": origin bottom-left, y up, whatever the page's rotation. */
function inFrame(page: PDFPage, draw: (f: { width: number; height: number }) => void) {
  const f = frameOf(page);
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...f.matrix));
  draw(f);
  page.pushOperators(popGraphicsState());
}

/**
 * The built-in PDF fonts only know Western European letters (WinAnsi). Anything else
 * (emoji, Greek, Chinese…) would make pdf-lib throw, so it becomes "?" and is counted.
 */
export class SafeText {
  replaced = 0;
  private ok = new Map<string, boolean>();
  constructor(readonly font: PDFFont) {}
  clean(s: string) {
    let out = "";
    for (const ch of s.replace(/\t/g, "    ")) {
      let fine = this.ok.get(ch);
      if (fine === undefined) {
        try {
          this.font.encodeText(ch);
          this.font.widthOfTextAtSize(ch, 10);
          fine = true;
        } catch {
          fine = false;
        }
        this.ok.set(ch, fine);
      }
      if (fine) out += ch;
      else {
        out += "?";
        this.replaced++;
      }
    }
    return out;
  }
}

// Regular, bold, italic, bold italic.
const FONT_NAMES: Record<FontFamily, [StandardFonts, StandardFonts, StandardFonts, StandardFonts]> = {
  sans: [StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique, StandardFonts.HelveticaBoldOblique],
  serif: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic, StandardFonts.TimesRomanBoldItalic],
  mono: [StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique, StandardFonts.CourierBoldOblique],
};

function finish(doc: PDFDocument) {
  doc.setProducer("Atelino");
  return doc.save({ useObjectStreams: true });
}

/** Puts text, drawings, boxes and images on the pages. */
export async function applyEdits(bytes: ArrayBuffer | Uint8Array, items: EditItem[]) {
  const doc = await load(bytes);
  const pages = doc.getPages();
  const fonts = new Map<string, SafeText>();
  const fontFor = async (family: FontFamily, bold: boolean, italic = false) => {
    const key = `${family}-${bold}-${italic}`;
    if (!fonts.has(key)) fonts.set(key, new SafeText(await doc.embedFont(FONT_NAMES[family][(bold ? 1 : 0) + (italic ? 2 : 0)])));
    return fonts.get(key)!;
  };
  const images = new Map<string, Awaited<ReturnType<PDFDocument["embedPng"]>>>();

  for (const it of items) {
    const page = pages[it.page];
    if (!page) continue;
    if (it.kind === "text") {
      const safe = await fontFor(it.font, it.bold, it.italic);
      const c = it.cover;
      if (c) inFrame(page, ({ height }) => page.drawRectangle({ x: c.x, y: height - c.y - c.h, width: c.w, height: c.h, color: color(c.color) }));
      const lines = it.text.split(/\r?\n/).map((l) => safe.clean(l));
      // Retyped lines keep the width of the font they replace (see Fit).
      const squeeze = fitRatio(it.fit, (t) => safe.font.widthOfTextAtSize(new SafeText(safe.font).clean(t), it.size));
      const key = squeeze !== 1 ? page.node.newFontDictionary(safe.font.name, safe.font.ref) : null;
      inFrame(page, ({ height }) => {
        lines.forEach((line, i) => {
          if (!line) return;
          const y = height - it.y - it.size * BASELINE[it.font] - i * it.size * LINE_HEIGHT;
          if (!key) return page.drawText(line, { x: it.x, y, size: it.size, font: safe.font, color: color(it.color) });
          page.pushOperators(
            pushGraphicsState(),
            setFillingRgbColor(...hexToRgb(it.color)),
            beginText(),
            setFontAndSize(key, it.size),
            setCharacterSqueeze(squeeze * 100),
            setTextMatrix(1, 0, 0, 1, it.x, y),
            showText(safe.font.encodeText(line)),
            endText(),
            popGraphicsState(),
          );
        });
      });
    } else if (it.kind === "rect") {
      inFrame(page, ({ height }) => {
        const box = { x: it.x, y: height - it.y - it.h, width: it.w, height: it.h };
        if (it.style === "box") page.drawRectangle({ ...box, borderColor: color(it.color), borderWidth: it.width });
        else if (it.style === "whiteout") page.drawRectangle({ ...box, color: color(it.color) });
        else page.drawRectangle({ ...box, color: color(it.color), blendMode: BlendMode.Multiply });
      });
    } else if (it.kind === "ink") {
      if (it.points.length < 2) continue;
      const path = it.points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");
      inFrame(page, ({ height }) => {
        page.drawSvgPath(path, { x: 0, y: height, borderColor: color(it.color), borderWidth: it.width, borderLineCap: LineCapStyle.Round });
      });
    } else if (it.kind === "image") {
      const key = it.id;
      if (!images.has(key)) images.set(key, it.mime === "image/png" ? await doc.embedPng(it.bytes) : await doc.embedJpg(it.bytes));
      const img = images.get(key)!;
      inFrame(page, ({ height }) => page.drawImage(img, { x: it.x, y: height - it.y - it.h, width: it.w, height: it.h }));
    }
  }
  const replaced = [...fonts.values()].reduce((n, f) => n + f.replaced, 0);
  return { bytes: await finish(doc), replaced };
}

/** New page order, with extra rotation; pages left out are deleted. */
export async function organize({ bytes, pages }: OrganizeIn) {
  if (!pages.length) throw { code: "unsupported", message: msg("Keep at least one page.") };
  const src = await load(bytes);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, pages.map((p) => p.index));
  copied.forEach((page, i) => {
    const turn = pages[i].rotate;
    if (turn) page.setRotation(degrees((((page.getRotation().angle + turn) % 360) + 360) % 360));
    out.addPage(page);
  });
  const title = src.getTitle();
  if (title) out.setTitle(title);
  return { bytes: await finish(out), pages: out.getPageCount() };
}

/** Writes a number on every page (or every page but the first). */
export async function addNumbers({ bytes, template, start, position, size, skipFirst, margin }: NumbersIn) {
  const doc = await load(bytes);
  const safe = new SafeText(await doc.embedFont(StandardFonts.Helvetica));
  const font = safe.font;
  const pages = doc.getPages();
  const counted = skipFirst ? pages.length - 1 : pages.length;
  pages.forEach((page, i) => {
    if (skipFirst && i === 0) return;
    const n = start + (skipFirst ? i - 1 : i);
    const text = safe.clean(pageLabel(template, n, start + counted - 1));
    inFrame(page, (f) => {
      const { x, y } = numberAnchor(position, f, font.widthOfTextAtSize(text, size), size, margin);
      page.drawText(text, { x, y, size, font, color: rgb(0.2, 0.2, 0.2) });
    });
  });
  return { bytes: await finish(doc), pages: pages.length };
}

/** Large see-through text across the middle of every page. */
export async function watermark({ bytes, text, size, color: hex, opacity, angle }: WatermarkIn) {
  const doc = await load(bytes);
  const safe = new SafeText(await doc.embedFont(StandardFonts.HelveticaBold));
  const font = safe.font;
  const clean = safe.clean(text.trim());
  if (!clean) throw { code: "unsupported", message: msg("Type the watermark text.") };
  const pages = doc.getPages();
  for (const page of pages) {
    inFrame(page, (f) => {
      // Shrink to fit the page's width (or its diagonal when tilted).
      const room = (angle ? Math.hypot(f.width, f.height) : f.width) * 0.85;
      const s = Math.min(size, (size * room) / Math.max(1, font.widthOfTextAtSize(clean, size)));
      const w = font.widthOfTextAtSize(clean, s);
      const capH = s * 0.72;
      const a = (angle * Math.PI) / 180;
      // Start the baseline so the middle of the text lands on the middle of the page.
      const x = f.width / 2 - (Math.cos(a) * w) / 2 + (Math.sin(a) * capH) / 2;
      const y = f.height / 2 - (Math.sin(a) * w) / 2 - (Math.cos(a) * capH) / 2;
      page.drawText(clean, { x, y, size: s, font, color: color(hex), opacity, rotate: degrees(angle) });
    });
  }
  return { bytes: await finish(doc), pages: pages.length, replaced: safe.replaced };
}

const SIZES = { a4: [595.28, 841.89], letter: [612, 792] } as const;

/** One page per image. "fit" makes each page the size of its image at 96 dpi. */
export async function imagesToPdf({ images, size, orientation, margin }: ImagesIn, onProgress?: (p: number) => void) {
  if (!images.length) throw { code: "unsupported", message: msg("Add at least one image.") };
  const doc = await PDFDocument.create();
  for (let i = 0; i < images.length; i++) {
    const im = images[i];
    const img = im.mime === "image/png" ? await doc.embedPng(im.bytes) : await doc.embedJpg(im.bytes);
    const iw = (im.width * 72) / 96;
    const ih = (im.height * 72) / 96;
    let pw: number, ph: number;
    if (size === "fit") {
      pw = iw + margin * 2;
      ph = ih + margin * 2;
    } else {
      const [a, b] = SIZES[size];
      const landscape = orientation === "landscape" || (orientation === "auto" && im.width > im.height);
      [pw, ph] = landscape ? [b, a] : [a, b];
    }
    const page = doc.addPage([pw, ph]);
    const scale = Math.min((pw - margin * 2) / iw, (ph - margin * 2) / ih, 1); // never blown up past its own size
    const w = iw * scale;
    const h = ih * scale;
    page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
    onProgress?.((i + 1) / images.length);
  }
  return { bytes: await finish(doc), pages: images.length };
}

/**
 * Lays the words OCR found over the pages as invisible text, so the file can be searched,
 * selected and copied while the pages look exactly as before. Each word is stretched to
 * the width OCR measured, so a selection lines up with the picture of the word.
 */
export async function addTextLayer(bytes: ArrayBuffer | Uint8Array, pages: TextLayerPage[]) {
  const doc = await load(bytes);
  const all = doc.getPages();
  const safe = new SafeText(await doc.embedFont(StandardFonts.Helvetica));
  let words = 0;
  for (const p of pages) {
    const page = all[p.index];
    if (!page || !p.words.length) continue;
    const key = page.node.newFontDictionary(safe.font.name, safe.font.ref);
    inFrame(page, ({ height }) => {
      page.pushOperators(beginText(), setTextRenderingMode(TextRenderingMode.Invisible));
      for (const w of p.words) {
        const text = safe.clean(w.text);
        const size = w.size / p.scale;
        const natural = safe.font.widthOfTextAtSize(text + " ", size);
        if (!natural || size < 1) continue;
        const squeeze = Math.min(400, Math.max(10, ((w.w / p.scale) / natural) * 100));
        page.pushOperators(
          setFontAndSize(key, size),
          setCharacterSqueeze(Math.round(squeeze * 10) / 10),
          setTextMatrix(1, 0, 0, 1, w.x / p.scale, height - w.baseline / p.scale),
          // A trailing space keeps words apart when the text is copied.
          showText(safe.font.encodeText(text + " ")),
        );
        words++;
      }
      page.pushOperators(endText());
    });
  }
  return { bytes: await finish(doc), words, replaced: safe.replaced };
}
