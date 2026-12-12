import { describe, expect, it } from "vitest";
import { cleanExif, readMeta, writeJpegMeta, writePngIcc } from "../image-meta";

const enc = (s: string) => new TextEncoder().encode(s);
const cat = (...p: Uint8Array[]) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let a = 0; for (const x of p) { o.set(x, a); a += x.length; } return o; };
const seg = (m: number, body: Uint8Array) => cat(new Uint8Array([0xff, m, (body.length + 2) >> 8, (body.length + 2) & 255]), body);

// A big-endian TIFF block with one IFD: orientation 6 (turned), and a pointer to a thumbnail IFD.
function tiff() {
  const b = new Uint8Array(8 + 2 + 12 + 4);
  b.set(enc("MM"), 0); b[3] = 42; b[7] = 8;
  b[9] = 1; // one entry
  b.set([0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0], 10);
  b[25] = 99; // next IFD offset (thumbnail)
  return b;
}

const SOS = new Uint8Array([0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9]);

describe("image metadata", () => {
  const original = cat(new Uint8Array([0xff, 0xd8]), seg(0xe0, enc("JFIF\0xx")), seg(0xe1, cat(enc("Exif\0\0"), tiff())),
    seg(0xe2, cat(enc("ICC_PROFILE\0"), new Uint8Array([2, 2]), enc("-part2"))), seg(0xe2, cat(enc("ICC_PROFILE\0"), new Uint8Array([1, 2]), enc("profile"))), SOS);

  it("reads the colour profile (in order) and the EXIF of a JPEG", async () => {
    const m = await readMeta(original);
    expect(new TextDecoder().decode(m.icc!)).toBe("profile-part2");
    expect(m.exif!.length).toBe(tiff().length);
  });

  it("makes the EXIF upright and drops its preview", () => {
    const c = cleanExif(tiff());
    expect([c[18], c[19]]).toEqual([0, 1]);
    expect(c[25]).toBe(0);
  });

  it("puts both back into a JPEG the browser wrote, keeping the picture data", async () => {
    const fresh = cat(new Uint8Array([0xff, 0xd8]), seg(0xe0, enc("JFIF\0yy")), seg(0xdb, new Uint8Array([7, 7])), SOS);
    const out = writeJpegMeta(fresh, await readMeta(original));
    const back = await readMeta(out);
    expect(new TextDecoder().decode(back.icc!)).toBe("profile-part2");
    expect([back.exif![18], back.exif![19]]).toEqual([0, 1]);
    expect([...out.subarray(out.length - SOS.length)]).toEqual([...SOS]);
    expect(new TextDecoder().decode(out.subarray(6, 10))).toBe("JFIF");
  });

  it("puts a colour profile into a PNG and reads it back", async () => {
    const chunk = (type: string, data: Uint8Array) => { const o = new Uint8Array(12 + data.length); new DataView(o.buffer).setUint32(0, data.length); o.set(enc(type), 4); o.set(data, 8); return o; };
    const png = cat(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", new Uint8Array(13)), chunk("sRGB", new Uint8Array([0])), chunk("IDAT", new Uint8Array([1, 2])), chunk("IEND", new Uint8Array()));
    const out = await writePngIcc(png, enc("my profile"));
    expect(new TextDecoder().decode((await readMeta(out)).icc!)).toBe("my profile");
    expect(new TextDecoder().decode(out).includes("sRGB")).toBe(false);
  });
});
