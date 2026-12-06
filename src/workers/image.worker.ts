/// <reference lib="webworker" />
// Image re-encoding off the main thread with OffscreenCanvas.

type Msg = { id: number; type: string; payload: unknown };
type EncodeIn = { file: Blob; type: "image/jpeg" | "image/webp" | "image/png"; quality: number; maxWidth: number | null };

const post = (m: unknown) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);

async function encode({ file, type, quality, maxWidth }: EncodeIn) {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw { code: "corrupt", message: "This image couldn't be opened. It may be damaged or in a format your browser can't read." };
  }
  const scale = maxWidth && bmp.width > maxWidth ? maxWidth / bmp.width : 1;
  const width = Math.max(1, Math.round(bmp.width * scale));
  const height = Math.max(1, Math.round(bmp.height * scale));
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw { code: "unsupported", message: "Your browser can't draw images in the background." };
  if (type === "image/jpeg") {
    // JPEG has no transparency: put a white background behind it.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(bmp, 0, 0, width, height);
  bmp.close();
  const blob = await canvas.convertToBlob({ type, quality: quality / 100 });
  if (blob.type !== type) throw { code: "unsupported", message: `Your browser can't save ${type.split("/")[1].toUpperCase()} files. Pick another format.` };
  return { blob, width, height, originalWidth: Math.round(width / scale), originalHeight: Math.round(height / scale) };
}

async function sample() {
  const w = 1600, h = 1000;
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#0e6b5c");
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
    else if (type === "sample") post({ id, result: await sample() });
    else post({ id, error: { code: "unsupported", message: `Unknown task ${type}` } });
  } catch (err) {
    post({ id, error: err && typeof err === "object" && "code" in err ? err : { code: "unknown", message: String(err) } });
  }
};
