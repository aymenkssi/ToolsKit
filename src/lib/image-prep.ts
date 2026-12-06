"use client";

// Turns images into bytes a PDF can hold: PNG (keeps transparency) or JPEG (photos).

export type PreparedImage = { bytes: Uint8Array; mime: "image/png" | "image/jpeg"; url: string; width: number; height: number };

export async function canvasToImage(canvas: HTMLCanvasElement): Promise<PreparedImage> {
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (!blob) throw new Error("png");
  return { bytes: new Uint8Array(await blob.arrayBuffer()), mime: "image/png", url: URL.createObjectURL(blob), width: canvas.width, height: canvas.height };
}

/** Cuts the empty border off a drawing. Returns null when nothing was drawn. */
export function trim(src: HTMLCanvasElement, pad = 6) {
  const ctx = src.getContext("2d")!;
  const { width, height } = src;
  const data = ctx.getImageData(0, 0, width, height).data;
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  x1 = Math.min(width - 1, x1 + pad);
  y1 = Math.min(height - 1, y1 + pad);
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext("2d")!.drawImage(src, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/** Any image file to PNG or JPEG bytes the PDF can hold, at most `max` pixels on a side. */
export async function prepareImage(file: Blob, { max = 2000, clearWhite = false } = {}): Promise<PreparedImage> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  if (clearWhite) {
    // Paper turns see-through, so a photographed signature sits on the page like ink.
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const light = Math.min(d[i], d[i + 1], d[i + 2]);
      if (light > 200) d[i + 3] = Math.round(d[i + 3] * Math.max(0, (235 - light) / 35));
    }
    ctx.putImageData(img, 0, 0);
    return canvasToImage(trim(canvas, 2) ?? canvas);
  }
  const png = file.type === "image/png" || file.type === "image/gif" || file.type === "image/webp";
  if (png) return canvasToImage(canvas);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
  if (!blob) throw new Error("jpeg");
  return { bytes: new Uint8Array(await blob.arrayBuffer()), mime: "image/jpeg", url: URL.createObjectURL(blob), width: canvas.width, height: canvas.height };
}

