// Carrying a photo's colour profile and camera details (EXIF) over to the edited copy, so saving
// it changes only the pixels that were edited. Works on the files' bytes; no decoding.

export type ImageMeta = { icc: Uint8Array | null; exif: Uint8Array | null };

const ascii = (b: Uint8Array, at: number, s: string) => [...s].every((c, i) => b[at + i] === c.charCodeAt(0));
const u16 = (b: Uint8Array, at: number) => (b[at] << 8) | b[at + 1];
const u32 = (b: Uint8Array, at: number) => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;

type Segment = { marker: number; start: number; end: number }; // start at 0xFF, end after the payload

function jpegSegments(b: Uint8Array): Segment[] {
  const out: Segment[] = [];
  if (b[0] !== 0xff || b[1] !== 0xd8) return out;
  let p = 2;
  while (p + 4 <= b.length && b[p] === 0xff) {
    const marker = b[p + 1];
    if (marker === 0xda || marker === 0xd9) break; // image data starts: no more headers
    const len = u16(b, p + 2);
    out.push({ marker, start: p, end: p + 2 + len });
    p += 2 + len;
  }
  return out;
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

type Chunk = { type: string; start: number; end: number; data: Uint8Array };

function pngChunks(b: Uint8Array): Chunk[] {
  const out: Chunk[] = [];
  if (!ascii(b, 1, "PNG")) return out;
  let p = 8;
  while (p + 12 <= b.length) {
    const len = u32(b, p);
    const type = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
    out.push({ type, start: p, end: p + 12 + len, data: b.subarray(p + 8, p + 8 + len) });
    p += 12 + len;
    if (type === "IEND") break;
  }
  return out;
}

/** The colour profile and EXIF block of a JPEG or PNG, where it has them. */
export async function readMeta(file: Uint8Array): Promise<ImageMeta> {
  if (file[0] === 0xff && file[1] === 0xd8) {
    let exif: Uint8Array | null = null;
    const parts: { seq: number; data: Uint8Array }[] = [];
    for (const s of jpegSegments(file)) {
      const body = s.start + 4;
      if (s.marker === 0xe1 && !exif && ascii(file, body, "Exif\0\0")) exif = file.slice(body + 6, s.end);
      if (s.marker === 0xe2 && ascii(file, body, "ICC_PROFILE\0")) parts.push({ seq: file[body + 12], data: file.subarray(body + 14, s.end) });
    }
    parts.sort((a, b) => a.seq - b.seq);
    const size = parts.reduce((n, p) => n + p.data.length, 0);
    const icc = size ? new Uint8Array(size) : null;
    let at = 0;
    for (const p of parts) { icc!.set(p.data, at); at += p.data.length; }
    return { icc, exif };
  }
  for (const c of pngChunks(file)) {
    if (c.type === "iCCP") {
      const zero = c.data.indexOf(0);
      try {
        return { icc: await inflate(c.data.subarray(zero + 2)), exif: null };
      } catch {
        return { icc: null, exif: null };
      }
    }
  }
  return { icc: null, exif: null };
}

/**
 * EXIF made safe for the edited copy: the picture is saved upright, so its orientation becomes
 * "normal", and the small preview inside (which still shows the mark) is dropped.
 */
export function cleanExif(tiff: Uint8Array): Uint8Array {
  const b = tiff.slice();
  const le = b[0] === 0x49; // "II": little-endian
  const r16 = (at: number) => (le ? b[at] | (b[at + 1] << 8) : (b[at] << 8) | b[at + 1]);
  const r32 = (at: number) => (le ? (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0 : u32(b, at));
  const w16 = (at: number, v: number) => { if (le) { b[at] = v & 255; b[at + 1] = v >> 8; } else { b[at] = v >> 8; b[at + 1] = v & 255; } };
  if (b.length < 8 || r16(2) !== 42) return b;
  const ifd = r32(4);
  if (ifd + 2 > b.length) return b;
  const count = r16(ifd);
  for (let i = 0; i < count; i++) {
    const e = ifd + 2 + i * 12;
    if (e + 12 > b.length) break;
    if (r16(e) === 0x0112) w16(e + 8, 1);
  }
  const next = ifd + 2 + count * 12;
  if (next + 4 <= b.length) b[next] = b[next + 1] = b[next + 2] = b[next + 3] = 0;
  return b;
}

function segment(marker: number, payload: Uint8Array) {
  const s = new Uint8Array(4 + payload.length);
  s[0] = 0xff; s[1] = marker; s[2] = (payload.length + 2) >> 8; s[3] = (payload.length + 2) & 255;
  s.set(payload, 4);
  return s;
}

function concat(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** A JPEG with the colour profile and EXIF put back, right after its own header. */
export function writeJpegMeta(jpeg: Uint8Array, meta: ImageMeta): Uint8Array {
  if (!meta.icc && !meta.exif) return jpeg;
  const segs = jpegSegments(jpeg);
  // Drop any profile or EXIF the browser wrote; keep the rest in place.
  const keep = segs.filter((s) => !(s.marker === 0xe1 || (s.marker === 0xe2 && ascii(jpeg, s.start + 4, "ICC_PROFILE\0"))));
  const jfif = keep.find((s) => s.marker === 0xe0);
  const head = jfif ? [jpeg.subarray(jfif.start, jfif.end)] : [];
  const rest = keep.filter((s) => s !== jfif).map((s) => jpeg.subarray(s.start, s.end));
  const added: Uint8Array[] = [];
  if (meta.exif) {
    const exif = cleanExif(meta.exif);
    if (exif.length + 8 < 65533) added.push(segment(0xe1, concat([new TextEncoder().encode("Exif\0\0"), exif])));
  }
  if (meta.icc) {
    const MAX = 65519;
    const n = Math.ceil(meta.icc.length / MAX);
    for (let i = 0; i < n; i++) {
      added.push(segment(0xe2, concat([new TextEncoder().encode("ICC_PROFILE\0"), new Uint8Array([i + 1, n]), meta.icc.subarray(i * MAX, (i + 1) * MAX)])));
    }
  }
  const tail = segs.length ? jpeg.subarray(segs[segs.length - 1].end) : jpeg.subarray(2);
  return concat([jpeg.subarray(0, 2), ...head, ...added, ...rest, tail]);
}

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(b: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A PNG with the colour profile put back (replacing any colour-space chunks the browser wrote). */
export async function writePngIcc(png: Uint8Array, icc: Uint8Array | null): Promise<Uint8Array> {
  if (!icc) return png;
  const chunks = pngChunks(png);
  if (!chunks.length || chunks[0].type !== "IHDR") return png;
  const body = concat([new TextEncoder().encode("ICC Profile\0"), new Uint8Array([0]), await deflate(icc)]);
  const typed = concat([new TextEncoder().encode("iCCP"), body]);
  const chunk = new Uint8Array(12 + body.length);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, body.length);
  chunk.set(typed, 4);
  dv.setUint32(8 + body.length, crc32(typed));
  const parts: Uint8Array[] = [png.subarray(0, 8)];
  for (const c of chunks) {
    if (c.type === "iCCP" || c.type === "sRGB" || c.type === "gAMA" || c.type === "cHRM") continue;
    parts.push(png.subarray(c.start, c.end));
    if (c.type === "IHDR") parts.push(chunk);
  }
  return concat(parts);
}
