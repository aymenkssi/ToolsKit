// Finds and removes hidden data in image files without re-encoding the pixels.
// JPEG: drops EXIF, XMP, IPTC and comment segments. PNG: drops text, EXIF and time chunks.
// WebP: drops EXIF and XMP chunks. Colour profiles are kept so colours don't shift.

export type Found = { kind: "exif" | "gps" | "camera" | "date" | "software" | "xmp" | "iptc" | "comment" | "text"; label: string };
export type StripResult =
  | { ok: true; bytes: Uint8Array; found: Found[]; removedBytes: number }
  | { ok: false; reason: "unsupported" | "rotated" | "corrupt"; found: Found[] };

const ascii = (b: Uint8Array, start: number, len: number) => String.fromCharCode(...b.subarray(start, start + len));

/** Reads the parts of an EXIF block people care about: location, camera, date, software, orientation. */
export function readExif(tiff: Uint8Array): { found: Found[]; orientation: number } {
  const found: Found[] = [];
  let orientation = 1;
  if (tiff.length < 8) return { found, orientation };
  const le = tiff[0] === 0x49;
  const dv = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const u16 = (o: number) => dv.getUint16(o, le);
  const u32 = (o: number) => dv.getUint32(o, le);
  const str = (count: number, entry: number) => {
    const at = count > 4 ? u32(entry + 8) : entry + 8;
    if (at + count > tiff.length) return "";
    return ascii(tiff, at, count).replace(/\0+$/, "").trim();
  };
  try {
    const ifd = u32(4);
    const n = u16(ifd);
    let make = "", model = "";
    for (let i = 0; i < n; i++) {
      const e = ifd + 2 + i * 12;
      if (e + 12 > tiff.length) break;
      const tag = u16(e);
      const count = u32(e + 4);
      if (tag === 0x010f) make = str(count, e);
      else if (tag === 0x0110) model = str(count, e);
      else if (tag === 0x0132) found.push({ kind: "date", label: `Date taken: ${str(count, e)}` });
      else if (tag === 0x0131) found.push({ kind: "software", label: `Software: ${str(count, e)}` });
      else if (tag === 0x0112) orientation = u16(e + 8);
      else if (tag === 0x8825) found.push({ kind: "gps", label: "GPS location" });
    }
    const camera = [make, model.startsWith(make) ? model.slice(make.length).trim() : model].filter(Boolean).join(" ");
    if (camera) found.push({ kind: "camera", label: `Camera: ${camera}` });
  } catch {
    /* a damaged EXIF block is still removed */
  }
  return { found, orientation };
}

function jpeg(b: Uint8Array): StripResult {
  const found: Found[] = [];
  const keep: Uint8Array[] = [b.subarray(0, 2)];
  let orientation = 1;
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return { ok: false, reason: "corrupt", found };
    const marker = b[i + 1];
    if (marker === 0xff) { i++; continue; } // fill byte
    if (marker === 0xda) { keep.push(b.subarray(i)); i = b.length; break; } // image data to the end
    if (marker >= 0xd0 && marker <= 0xd7) { keep.push(b.subarray(i, i + 2)); i += 2; continue; }
    const len = (b[i + 2] << 8) | b[i + 3];
    const end = i + 2 + len;
    if (len < 2 || end > b.length) return { ok: false, reason: "corrupt", found };
    const body = b.subarray(i + 4, end);
    let drop = false;
    if (marker === 0xe1 && ascii(body, 0, 6) === "Exif\0\0") {
      drop = true;
      const r = readExif(body.subarray(6));
      orientation = r.orientation;
      found.push({ kind: "exif", label: "EXIF block" }, ...r.found);
    } else if (marker === 0xe1) {
      drop = true;
      found.push({ kind: "xmp", label: "XMP metadata" });
    } else if (marker === 0xed) {
      drop = true;
      found.push({ kind: "iptc", label: "IPTC captions and credits" });
    } else if (marker === 0xfe) {
      drop = true;
      found.push({ kind: "comment", label: "Comment" });
    } else if (marker === 0xe2 && ascii(body, 0, 11) !== "ICC_PROFILE") {
      drop = true; // FlashPix and other extras, but never the colour profile
    } else if (marker >= 0xe3 && marker <= 0xec && marker !== 0xee) {
      drop = true; // maker-specific APP segments
    }
    if (!drop) keep.push(b.subarray(i, end));
    i = end;
  }
  if (orientation > 1) return { ok: false, reason: "rotated", found };
  return finish(b, keep, found);
}


function png(b: Uint8Array): StripResult {
  const found: Found[] = [];
  const keep: Uint8Array[] = [b.subarray(0, 8)];
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let i = 8;
  while (i + 12 <= b.length) {
    const len = dv.getUint32(i);
    const type = ascii(b, i + 4, 4);
    const end = i + 12 + len;
    if (end > b.length) return { ok: false, reason: "corrupt", found };
    if (type === "eXIf") {
      const r = readExif(b.subarray(i + 8, i + 8 + len));
      if (r.orientation > 1) return { ok: false, reason: "rotated", found };
      found.push({ kind: "exif", label: "EXIF block" }, ...r.found);
    } else if (type === "tEXt" || type === "iTXt" || type === "zTXt") {
      const key = ascii(b, i + 8, Math.min(len, 79)).split("\0")[0];
      found.push(key === "XML:com.adobe.xmp" ? { kind: "xmp", label: "XMP metadata" } : { kind: "text", label: `Text note: ${key}` });
    } else if (type === "tIME") {
      found.push({ kind: "date", label: "Last-changed time" });
    } else keep.push(b.subarray(i, end));
    i = end;
    if (type === "IEND") break;
  }
  return finish(b, keep, found);
}

function webp(b: Uint8Array): StripResult {
  const found: Found[] = [];
  const parts: Uint8Array[] = [];
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let vp8x: Uint8Array | null = null;
  let i = 12;
  while (i + 8 <= b.length) {
    const type = ascii(b, i, 4);
    const len = dv.getUint32(i + 4, true);
    const end = i + 8 + len + (len & 1);
    if (i + 8 + len > b.length) return { ok: false, reason: "corrupt", found };
    if (type === "EXIF") {
      const r = readExif(b.subarray(i + 8, i + 8 + len));
      if (r.orientation > 1) return { ok: false, reason: "rotated", found };
      found.push({ kind: "exif", label: "EXIF block" }, ...r.found);
    } else if (type === "XMP ") {
      found.push({ kind: "xmp", label: "XMP metadata" });
    } else {
      const chunk = b.slice(i, Math.min(end, b.length));
      if (type === "VP8X") vp8x = chunk;
      parts.push(chunk);
    }
    i = end;
  }
  if (vp8x) vp8x[8] &= ~(0x08 | 0x04); // clear the "has EXIF" and "has XMP" flags
  const size = parts.reduce((n, p) => n + p.length, 4);
  const head = new Uint8Array(12);
  head.set(b.subarray(0, 12));
  new DataView(head.buffer).setUint32(4, size, true);
  return finish(b, [head, ...parts], found);
}

function finish(original: Uint8Array, parts: Uint8Array[], found: Found[]): StripResult {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const bytes = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    bytes.set(p, o);
    o += p.length;
  }
  return { ok: true, bytes, found, removedBytes: original.length - total };
}

export function stripMetadata(bytes: Uint8Array, type: string): StripResult {
  try {
    if (type === "image/jpeg") return jpeg(bytes);
    if (type === "image/png") return png(bytes);
    if (type === "image/webp") return webp(bytes);
  } catch {
    return { ok: false, reason: "corrupt", found: [] };
  }
  return { ok: false, reason: "unsupported", found: [] };
}

