"use client";

import { useT } from "@/lib/i18n/client";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatBytes } from "@/components/ui/files";
import { useIncoming } from "@/lib/incoming";
import { sniffFile } from "@/lib/route";
import { createWorkerClient, type WorkerError } from "@/lib/worker-client";

export const IMAGE_ACCEPT = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/bmp", ".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".bmp"];
export const IMAGE_LABEL = "JPEG · PNG · WebP · GIF · AVIF · BMP";
const MAX = 50 * 1024 * 1024;

export type LoadedImage = { file: File; type: string; width: number; height: number };

export function useObjectUrl(blob: Blob | null) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url;
}

/** One image in, decoded once by the image worker to check it opens and to read its size. */
export function useImageFile(slug: string) {
  const tr = useT();
  const client = useMemo(() => createWorkerClient(() => new Worker(new URL("../../workers/image.worker.ts", import.meta.url), { type: "module" })), []);
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [formats, setFormats] = useState<string[]>(["image/png", "image/jpeg"]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    client.warm();
    client.call<string[]>("formats", null).then(setFormats, () => {});
    return () => client.cancel();
  }, [client]);

  async function open(file: File) {
    setError(null);
    if (file.size > MAX) {
      setError(tr("This image is {size}. The limit is {max}.", { size: formatBytes(file.size, tr.locale), max: formatBytes(MAX, tr.locale) }));
      return;
    }
    try {
      const [type, size] = await Promise.all([sniffFile(file), client.call<{ width: number; height: number }>("probe", file)]);
      setImage({ file, type, ...size });
    } catch (e) {
      setError((e as WorkerError).message);
    }
  }

  async function sample() {
    const b = await client.call<Blob>("sample", null);
    await open(new File([b], "sample-photo.png", { type: "image/png" }));
  }

  useIncoming(slug, ({ files }) => {
    if (files[0]) void open(files[0]);
  });

  return { client, image, formats, error, setError, open, sample, reset: () => { setImage(null); setError(null); } };
}

export const FORMAT_NAME: Record<string, string> = {
  "image/png": "PNG", "image/jpeg": "JPEG", "image/webp": "WebP", "image/avif": "AVIF", "image/gif": "GIF", "image/bmp": "BMP",
};
export const FORMAT_EXT: Record<string, string> = {
  "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/avif": "avif",
};

export type Encoded = { blob: Blob; width: number; height: number; originalWidth: number; originalHeight: number };
type Client = ReturnType<typeof createWorkerClient>;
export type EncodeParams = { type: string; quality: number; width?: number; height?: number; maxWidth?: number | null };

/**
 * Re-encodes whenever the file or a setting changes, debounced so sliders stay smooth.
 * One worker stays alive (restarting it would need the network); stale answers are dropped.
 */
export function useEncode(client: Client, file: File | null, params: EncodeParams | null) {
  const key = params ? JSON.stringify(params) : "";
  // Each result remembers the file and settings it was made from, so a download
  // never hands over an image that no longer matches what's on screen.
  const [res, setRes] = useState<{ file: File; key: string; out: Encoded } | null>(null);
  const [err, setErr] = useState<{ file: File; key: string; message: string } | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const mine = ++seq.current;
    if (!file || !params) return;
    const t = setTimeout(async () => {
      try {
        const out = await client.call<Encoded>("encode", { file, ...params });
        if (mine === seq.current) setRes({ file, key, out });
      } catch (e) {
        const error = e as WorkerError;
        if (mine === seq.current && error.code !== "cancelled") setErr({ file, key, message: error.message });
      }
    }, 250);
    return () => clearTimeout(t);
  }, [file, key, client]); // eslint-disable-line react-hooks/exhaustive-deps -- key stands for params

  const fresh = <T extends { file: File; key: string }>(v: T | null) => (v && file && v.file === file && v.key === key ? v : null);
  const out = fresh(res)?.out ?? null;
  const error = fresh(err)?.message ?? null;
  return {
    out,
    /** The latest result for this file, even if settings moved on: keeps the preview steady while re-encoding. */
    last: res && file && res.file === file ? res.out : null,
    busy: !!file && !!params && !out && !error,
    error,
    clear: () => {
      seq.current++;
      setRes(null);
      setErr(null);
    },
  };
}
