/// <reference lib="webworker" />
// Image re-encoding off the main thread with OffscreenCanvas.

type Msg = { id: number; type: string; payload: unknown };
type EncodeIn = { file: Blob; type: string; quality: number; maxWidth?: number | null; width?: number; height?: number };

const post = (m: unknown) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);

const MAX_SIDE = 16384;

async function open(file: Blob) {
  try {
    return await createImageBitmap(file);
  } catch {
    throw { code: "corrupt", message: "This image couldn't be opened. It may be damaged or in a format your browser can't read." };
  }
}

async function probe(file: Blob) {
  const bmp = await open(file);
  const r = { width: bmp.width, height: bmp.height };
  bmp.close();
  return r;
}

async function encode({ file, type, quality, maxWidth, width: w, height: h }: EncodeIn) {
  const bmp = await open(file);
  const scale = maxWidth && bmp.width > maxWidth ? maxWidth / bmp.width : 1;
  const width = Math.max(1, Math.round(w ?? bmp.width * scale));
  const height = Math.max(1, Math.round(h ?? bmp.height * scale));
  if (width > MAX_SIDE || height > MAX_SIDE) throw { code: "too_large", message: `The largest size is ${MAX_SIDE} pixels on a side.` };
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw { code: "unsupported", message: "Your browser can't draw images in the background." };
  if (type === "image/jpeg") {
    // JPEG has no transparency: put a white background behind it.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, width, height);
  const originalWidth = bmp.width;
  const originalHeight = bmp.height;
  bmp.close();
  const blob = await canvas.convertToBlob({ type, quality: quality / 100 });
  if (blob.type !== type) throw { code: "unsupported", message: `Your browser can't save ${type.split("/")[1].toUpperCase()} files. Pick another format.` };
  return { blob, width, height, originalWidth, originalHeight };
}

type TransformIn = { file: Blob; type: string; quality: number; crop?: { x: number; y: number; w: number; h: number }; turns?: number; flipH?: boolean; flipV?: boolean };

/** Crop, then quarter turns, then mirror, as seen on screen. */
async function transform({ file, type, quality, crop, turns = 0, flipH, flipV }: TransformIn) {
  const bmp = await open(file);
  const x = Math.max(0, Math.min(bmp.width - 1, Math.round(crop?.x ?? 0)));
  const y = Math.max(0, Math.min(bmp.height - 1, Math.round(crop?.y ?? 0)));
  const w = Math.max(1, Math.min(bmp.width - x, Math.round(crop?.w ?? bmp.width)));
  const h = Math.max(1, Math.min(bmp.height - y, Math.round(crop?.h ?? bmp.height)));
  const q = ((turns % 4) + 4) % 4;
  const width = q % 2 ? h : w;
  const height = q % 2 ? w : h;
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw { code: "unsupported", message: "Your browser can't draw images in the background." };
  if (type === "image/jpeg") {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
  }
  ctx.translate(width / 2, height / 2);
  ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  ctx.rotate((q * Math.PI) / 2);
  ctx.drawImage(bmp, x, y, w, h, -w / 2, -h / 2, w, h);
  bmp.close();
  const blob = await canvas.convertToBlob({ type, quality: quality / 100 });
  if (blob.type !== type) throw { code: "unsupported", message: `Your browser can't save ${type.split("/")[1].toUpperCase()} files. Pick another format.` };
  return { blob, width, height };
}

/** Which formats this browser can write. Canvas falls back to PNG for ones it can't. */
async function formats() {
  const c = new OffscreenCanvas(2, 2);
  c.getContext("2d")!.fillRect(0, 0, 2, 2);
  const out: string[] = [];
  for (const t of ["image/png", "image/jpeg", "image/webp", "image/avif"]) {
    const b = await c.convertToBlob({ type: t, quality: 0.8 });
    if (b.type === t) out.push(t);
  }
  return out;
}

async function sample() {
  const w = 1600, h = 1000;
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#7a2e6a");
  g.addColorStop(0.5, "#e8c46a");
  g.addColorStop(1, "#c2417a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Some noise so compression has something to work on, like a real photo.
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 40;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = "rgba(255,255,255,.9)";
  ctx.font = "bold 96px sans-serif";
  ctx.fillText("Sample photo", 80, 160);
  return canvas.convertToBlob({ type: "image/png" });
}

self.onmessage = async (e: MessageEvent<Msg>) => {
  const { id, type, payload } = e.data;
  try {
    if (type === "encode") post({ id, result: await encode(payload as EncodeIn) });
    else if (type === "transform") post({ id, result: await transform(payload as TransformIn) });
    else if (type === "probe") post({ id, result: await probe(payload as Blob) });
    else if (type === "formats") post({ id, result: await formats() });
    else if (type === "sample") post({ id, result: await sample() });
    else post({ id, error: { code: "unsupported", message: `Unknown task ${type}` } });
  } catch (err) {
    post({ id, error: err && typeof err === "object" && "code" in err ? err : { code: "unknown", message: String(err) } });
  }
};
