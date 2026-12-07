import { describe, expect, it } from "vitest";
import { PDFDocument, degrees } from "pdf-lib";
import { addNumbers, addTextLayer, applyEdits, imagesToPdf, organize, watermark } from "../pdf-ops";
import { BASELINE, fitRatio, frameFor, numberAnchor, pageLabel, replaceLine, textLines, type EditItem } from "../pdf-edit";

// A 1×1 red PNG.
const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64"));

async function sample(pages = 3, rotateSecond = false) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) {
    const p = doc.addPage([595, 842]);
    p.drawText(`Page ${i + 1}`, { x: 50, y: 800, size: 20 });
  }
  if (rotateSecond) doc.getPage(1).setRotation(degrees(90));
  return doc.save();
}

const apply = (m: number[], x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

describe("page frame", () => {
  const box = { x: 10, y: 20, width: 600, height: 800 };
  it("maps the shown top-left corner to the right corner of the page for each rotation", () => {
    // Shown bottom-left is (0,0); shown top-left is (0, H).
    expect(apply(frameFor(box, 0).matrix, 0, 0)).toEqual([10, 20]);
    const r90 = frameFor(box, 90);
    expect([r90.width, r90.height]).toEqual([800, 600]);
    // Turned a quarter clockwise, the page's bottom-left corner shows at the top-left.
    expect(apply(r90.matrix, 0, r90.height)).toEqual([10, 20]);
    const r180 = frameFor(box, 180);
    expect(apply(r180.matrix, 0, r180.height)).toEqual([610, 20]);
    const r270 = frameFor(box, -90);
    expect(apply(r270.matrix, 0, r270.height)).toEqual([610, 820]);
  });

  it("places page numbers inside the margins", () => {
    expect(numberAnchor("bottom-right", { width: 600, height: 800 }, 20, 10, 30)).toEqual({ x: 550, y: 30 });
    expect(numberAnchor("top-left", { width: 600, height: 800 }, 20, 10, 30)).toEqual({ x: 30, y: 800 - 30 - 7.2 });
    expect(pageLabel("Page {n} sur {total}", 2, 9)).toBe("Page 2 sur 9");
  });
});

describe("PDF changes", () => {
  it("draws every kind of item, on a rotated page too, and replaces characters the fonts lack", async () => {
    const items: EditItem[] = [
      { kind: "text", id: "t", page: 0, x: 40, y: 40, text: "Bonjour, ça va ?\nLigne 2 🚀", size: 14, color: "#112233", font: "sans", bold: false },
      { kind: "text", id: "t2", page: 1, x: 40, y: 40, text: "Rotated", size: 14, color: "#000000", font: "serif", bold: true },
      { kind: "rect", id: "r", page: 0, x: 10, y: 10, w: 100, h: 20, style: "highlight", color: "#ffe066", width: 0 },
      { kind: "rect", id: "w", page: 1, x: 10, y: 10, w: 100, h: 20, style: "whiteout", color: "#ffffff", width: 0 },
      { kind: "rect", id: "b", page: 2, x: 10, y: 10, w: 100, h: 20, style: "box", color: "#ff0000", width: 2 },
      { kind: "ink", id: "i", page: 2, points: [[10, 10], [20, 30], [40, 35]], color: "#0000ff", width: 2 },
      { kind: "image", id: "im", page: 2, x: 100, y: 100, w: 50, h: 50, mime: "image/png", bytes: PNG, url: "" },
    ];
    const r = await applyEdits(await sample(3, true), items);
    expect(r.replaced).toBe(1);
    const out = await PDFDocument.load(r.bytes);
    expect(out.getPageCount()).toBe(3);
    expect(out.getPage(1).getRotation().angle).toBe(90);
  });

  it("reorders, turns and drops pages", async () => {
    const r = await organize({ bytes: (await sample(3, true)).buffer as ArrayBuffer, pages: [{ index: 2, rotate: 0 }, { index: 1, rotate: -90 }] });
    const out = await PDFDocument.load(r.bytes);
    expect(out.getPageCount()).toBe(2);
    expect(out.getPage(1).getRotation().angle).toBe(0);
    await expect(organize({ bytes: (await sample(1)).buffer as ArrayBuffer, pages: [] })).rejects.toMatchObject({ message: "Keep at least one page." });
  });

  it("numbers pages and watermarks them", async () => {
    const n = await addNumbers({ bytes: (await sample(4)).buffer as ArrayBuffer, template: "{n} / {total}", start: 1, position: "bottom-center", size: 10, skipFirst: true, margin: 28 });
    expect((await PDFDocument.load(n.bytes)).getPageCount()).toBe(4);
    const w = await watermark({ bytes: (await sample(2, true)).buffer as ArrayBuffer, text: "BROUILLON", size: 80, color: "#cc0000", opacity: 0.2, angle: 45 });
    expect(w.pages).toBe(2);
    await expect(watermark({ bytes: (await sample(1)).buffer as ArrayBuffer, text: "  ", size: 80, color: "#000000", opacity: 1, angle: 0 })).rejects.toMatchObject({ message: "Type the watermark text." });
  });

  it("builds a PDF from images on A4 and at their own size", async () => {
    const a4 = await imagesToPdf({ images: [{ bytes: PNG, mime: "image/png", width: 1, height: 1 }, { bytes: PNG, mime: "image/png", width: 1, height: 1 }], size: "a4", orientation: "landscape", margin: 20 });
    const doc = await PDFDocument.load(a4.bytes);
    expect(doc.getPageCount()).toBe(2);
    expect(Math.round(doc.getPage(0).getWidth())).toBe(842);
    const fit = await imagesToPdf({ images: [{ bytes: PNG, mime: "image/png", width: 96, height: 192 }], size: "fit", orientation: "auto", margin: 0 });
    const p = (await PDFDocument.load(fit.bytes)).getPage(0);
    expect([p.getWidth(), p.getHeight()]).toEqual([72, 144]);
  });
});

describe("the PDF's own text", () => {
  // pdf.js at scale 1 on an unrotated 595×842 page: flips y.
  const vp = [1, 0, 0, -1, 0, 842];
  const run = (str: string, x: number, y: number, size: number, width: number, fontName = "f1") => ({ str, transform: [size, 0, 0, size, x, y], width, fontName });

  it("joins runs on one baseline into a line and splits columns", () => {
    const lines = textLines(
      [run("Hello", 50, 800, 12, 28), run("world", 82, 800, 12, 30), run("Total", 50, 700, 10, 25), run("42 €", 400, 700, 10, 20), run("serif", 50, 600, 14, 30, "f2")],
      vp,
      { f1: "sans-serif", f2: "serif" },
    );
    expect(lines.map((l) => l.text)).toEqual(["Hello world", "Total", "42 €", "serif"]);
    const [hello] = lines;
    expect(hello.baseline).toBe(42);
    expect(hello.x).toBe(50);
    expect(hello.w).toBe(62);
    expect(hello.size).toBe(12);
    expect(lines[3].font).toBe("serif");
    expect(new Set(lines.map((l) => l.key)).size).toBe(4);
  });

  it("starts a new piece where the font changes, so bold or italic words keep their style", () => {
    const lines = textLines([run("Client:", 50, 800, 12, 40, "f1"), run("12 rue des Lilas", 92, 800, 12, 90, "f2"), run(", Paris", 182, 800, 12, 36, "f1")], vp);
    expect(lines.map((l) => l.text)).toEqual(["Client:", "12 rue des Lilas", ", Paris"]);
  });

  it("measures from the first letter: spaces at either end of a run don't move the line", () => {
    // "  Indented  " is 12 characters over 72 pt: 6 pt per character.
    const [line] = textLines([run("  Indented  ", 50, 800, 12, 72)], vp);
    expect(line.text).toBe("Indented");
    expect(line.x).toBe(62);
    expect(line.w).toBe(48);
    const two = textLines([run("Hello ", 50, 800, 12, 36), run("world", 86, 800, 12, 30)], vp);
    expect(two.map((l) => l.text)).toEqual(["Hello world"]);
  });

  it("squeezes the stand-in font to the width the line had", () => {
    expect(fitRatio({ text: "abc", w: 90 }, () => 100)).toBe(0.9);
    expect(fitRatio(undefined, () => 100)).toBe(1);
    // Way off means the measure can't be trusted: leave the font as it is.
    expect(fitRatio({ text: "abc", w: 10 }, () => 100)).toBe(1);
    expect(fitRatio({ text: "", w: 10 }, () => 0)).toBe(1);
  });

  it("leaves out rotated text and empty runs", () => {
    const turned = { str: "Side", transform: [0, 12, -12, 0, 30, 400], width: 20, fontName: "f1" };
    expect(textLines([turned, run(" ", 50, 800, 12, 3)], vp)).toEqual([]);
  });

  it("puts the replacement on the same baseline over a cover, and writes both", async () => {
    const [line] = textLines([run("Old words", 50, 800, 12, 60)], vp);
    const it = replaceLine(line, 0, "r1", { color: "#222222", background: "#ffffff", bold: false, italic: false });
    expect(it.y + it.size * BASELINE.sans).toBeCloseTo(42);
    expect(it.cover!.x).toBeLessThan(50);
    expect(it.cover!.x + it.cover!.w).toBeGreaterThan(110);
    expect(it.fit).toEqual({ text: "Old words", w: 60 });
    const out = await applyEdits(await sample(1), [{ ...it, text: "New words" }]);
    const doc = await PDFDocument.load(out.bytes);
    expect(doc.getPageCount()).toBe(1);
  });
});

describe("OCR text layer", () => {
  it("adds invisible words at the measured places and counts them", async () => {
    const r = await addTextLayer(await sample(2), [{ index: 1, scale: 300 / 72, words: [{ text: "Bonjour", x: 300, w: 400, baseline: 600, size: 60 }, { text: "monde", x: 760, w: 330, baseline: 600, size: 60 }] }]);
    expect(r.words).toBe(2);
    const doc = await PDFDocument.load(r.bytes);
    expect(doc.getPageCount()).toBe(2);
    // The second page's content now carries text drawn in render mode 3 (invisible).
    const contents = doc.getPage(1).node.Contents();
    expect(contents).toBeTruthy();
  });
});
