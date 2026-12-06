import { describe, expect, it } from "vitest";
import { csvToJson, detectDelimiter, jsonToCsv, parseCsv } from "@/lib/csv";
import { readExif, stripMetadata } from "@/lib/metadata";
import { chunks, parseRanges } from "@/lib/pages";
import { decodeJwt, entropyBits, makePassword, randomBelow, SETS, textStats } from "@/lib/text-tools";
import { sniffBytes, sniffText } from "@/lib/route";

describe("page ranges", () => {
  it("parses ranges, singles and open ends", () => {
    expect(parseRanges("1-3, 5, 8-", 9)).toEqual({ ok: true, groups: [[0, 1, 2], [4], [7, 8]] });
    expect(parseRanges("2–3", 5)).toEqual({ ok: true, groups: [[1, 2]] });
  });
  it("explains bad input", () => {
    expect(parseRanges("", 3)).toMatchObject({ ok: false });
    expect(parseRanges("4", 3)).toMatchObject({ ok: false, message: expect.stringContaining("goes past the end") });
    expect(parseRanges("3-1", 3)).toMatchObject({ ok: false, message: expect.stringContaining("backwards") });
    expect(parseRanges("a-b", 3)).toMatchObject({ ok: false });
    expect(parseRanges("0", 3)).toMatchObject({ ok: false });
  });
  it("cuts fixed-size chunks", () => {
    expect(chunks(5, 2)).toEqual([[0, 1], [2, 3], [4]]);
  });
});

describe("csv", () => {
  it("handles quotes, embedded commas, newlines and a BOM", () => {
    const { rows } = parseCsv('﻿a,b\n"x, y","say ""hi""\nthere"\r\n', ",");
    expect(rows).toEqual([["a", "b"], ["x, y", 'say "hi"\nthere']]);
  });
  it("detects semicolons and tabs", () => {
    expect(detectDelimiter("a;b;c\n1;2;3")).toBe(";");
    expect(detectDelimiter("a\tb\n1\t2")).toBe("\t");
  });
  it("types values only when they round-trip", () => {
    const r = csvToJson("id,zip,ok,n\n7,007,true,1.50", { header: true, types: true });
    expect(r).toMatchObject({ ok: true, value: [{ id: 7, zip: "007", ok: true, n: "1.50" }] });
  });
  it("round-trips through JSON and back", () => {
    const csv = 'name,note\n"Okafor, Ada","line1\nline2"';
    const j = csvToJson(csv, { header: true, types: true });
    if (!j.ok) throw new Error(j.message);
    const back = jsonToCsv(JSON.stringify(j.value));
    expect(back).toMatchObject({ ok: true, output: 'name,note\r\n"Okafor, Ada","line1\nline2"' });
  });
  it("refuses JSON that isn't rows", () => {
    expect(jsonToCsv("[1,2]")).toMatchObject({ ok: false });
    expect(jsonToCsv("{nope")).toMatchObject({ ok: false });
  });
});

describe("jwt", () => {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  it("decodes header and payload, ignoring Bearer", () => {
    const r = decodeJwt(`Bearer ${b64({ alg: "HS256" })}.${b64({ sub: "ü✓" })}.sig`);
    expect(r).toMatchObject({ ok: true, jwt: { header: { alg: "HS256" }, payload: { sub: "ü✓" } } });
  });
  it("explains malformed tokens", () => {
    expect(decodeJwt("a.b")).toMatchObject({ ok: false, message: expect.stringContaining("3 parts") });
    expect(decodeJwt("a.b.c.d.e")).toMatchObject({ ok: false, message: expect.stringContaining("encrypted") });
    expect(decodeJwt(`${b64({ a: 1 })}.bm90IGpzb24.x`)).toMatchObject({ ok: false, message: expect.stringContaining("payload") });
  });
});

describe("text stats", () => {
  it("counts graphemes and words across scripts", () => {
    const s = textStats("Hello world. 👍🏽 ok!\n\n日本語のテキスト");
    expect(s.characters).toBe(28); // the thumbs-up with a skin tone counts as one
    expect(s.words).toBeGreaterThanOrEqual(5);
    expect(s.paragraphs).toBe(2);
  });
  it("is all zero for empty text", () => {
    expect(textStats("")).toMatchObject({ words: 0, characters: 0, lines: 0 });
  });
});

describe("passwords", () => {
  it("has the requested length and one of each set", () => {
    for (let i = 0; i < 50; i++) {
      const p = makePassword(8, ["lower", "upper", "digits", "symbols"], false);
      expect(p).toHaveLength(8);
      for (const set of Object.values(SETS)) expect([...p].some((c) => set.includes(c))).toBe(true);
    }
  });
  it("leaves out look-alikes and rejects biased draws", () => {
    expect(makePassword(200, ["lower", "upper", "digits"], true)).not.toMatch(/[Il1O0o]/);
    let calls = 0;
    // First draw lands in the biased tail and must be redrawn.
    const fake = (a: Uint32Array) => ((a[0] = calls++ === 0 ? 0xffffffff : 5), a);
    expect(randomBelow(10, fake)).toBe(5);
    expect(calls).toBe(2);
  });
  it("estimates entropy", () => {
    expect(entropyBits(10, ["digits"], false)).toBe(33);
    expect(makePassword(2, ["lower", "upper", "digits"], false)).toBe("");
  });
});

describe("metadata", () => {
  const le16 = (n: number) => [n & 255, n >> 8];
  const le32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24];
  // TIFF: II*\0, IFD at 8 with Make "Cam" (inline), Orientation, GPS pointer.
  const tiff = (orientation: number) =>
    new Uint8Array([0x49, 0x49, 0x2a, 0, ...le32(8), ...le16(3),
      ...le16(0x010f), ...le16(2), ...le32(4), 0x43, 0x61, 0x6d, 0,
      ...le16(0x0112), ...le16(3), ...le32(1), ...le16(orientation), 0, 0,
      ...le16(0x8825), ...le16(4), ...le32(1), ...le32(50),
      0, 0, 0, 0]);
  const seg = (marker: number, body: number[]) => [0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 255, ...body];
  const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
  const jpeg = (orientation: number) =>
    new Uint8Array([0xff, 0xd8,
      ...seg(0xe0, ascii("JFIF\0")),
      ...seg(0xe1, [...ascii("Exif\0\0"), ...tiff(orientation)]),
      ...seg(0xe2, ascii("ICC_PROFILE\0xx")),
      ...seg(0xfe, ascii("hello")),
      0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9]);

  it("reads camera, GPS and orientation from EXIF", () => {
    const r = readExif(tiff(6));
    expect(r.orientation).toBe(6);
    expect(r.found.map((f) => f.kind).sort()).toEqual(["camera", "gps"]);
  });
  it("cuts EXIF and comments from a JPEG, keeps JFIF, ICC and image data", () => {
    const r = stripMetadata(jpeg(1), "image/jpeg");
    if (!r.ok) throw new Error(r.reason);
    const text = String.fromCharCode(...r.bytes);
    expect(text).not.toContain("Exif");
    expect(text).not.toContain("hello");
    expect(text).toContain("JFIF");
    expect(text).toContain("ICC_PROFILE");
    expect([...r.bytes.slice(-7)]).toEqual([0xff, 0xda, 0, 2, 1, 2, 3].slice(-5).concat([0xff, 0xd9]));
    expect(r.found.map((f) => f.kind)).toEqual(expect.arrayContaining(["exif", "gps", "camera", "comment"]));
  });
  it("refuses to strip a rotated photo in place", () => {
    expect(stripMetadata(jpeg(6), "image/jpeg")).toMatchObject({ ok: false, reason: "rotated" });
  });
  it("drops PNG text chunks and keeps the rest", () => {
    const chunk = (type: string, data: number[]) => [...[0, 0, 0, data.length].map((x) => x), ...ascii(type), ...data, 0, 0, 0, 0];
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...chunk("IHDR", [1, 2]), ...chunk("tEXt", ascii("Author\0me")), ...chunk("IEND", [])]);
    const r = stripMetadata(png, "image/png");
    if (!r.ok) throw new Error(r.reason);
    expect(String.fromCharCode(...r.bytes)).not.toContain("tEXt");
    expect(r.found[0]).toMatchObject({ kind: "text", label: "Text note: Author" });
    expect(r.removedBytes).toBe(12 + 9);
  });
  it("leaves formats it can't edit to the redraw path", () => {
    expect(stripMetadata(new Uint8Array([1]), "image/gif")).toMatchObject({ ok: false, reason: "unsupported" });
  });
});

describe("sniffing", () => {
  it("tells AVIF from MP4", () => {
    const avif = new Uint8Array([0, 0, 0, 0x1c, ...[..."ftypavif"].map((c) => c.charCodeAt(0))]);
    const mp4 = new Uint8Array([0, 0, 0, 0x1c, ...[..."ftypisom"].map((c) => c.charCodeAt(0))]);
    expect(sniffBytes(avif)).toBe("image/avif");
    expect(sniffBytes(mp4)).toBe("video/mp4");
  });
  it("routes CSV and URLs", () => {
    expect(sniffText("a,b\n1,2")).toBe("csv");
    expect(sniffText("https://example.com/x")).toBe("url");
  });
});
