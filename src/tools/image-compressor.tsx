"use client";

import { Download, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Field, Input, Select, Slider } from "@/components/ui/forms";
import { useIncoming } from "@/lib/incoming";
import { IMAGE_ACCEPT, IMAGE_LABEL } from "@/components/pages/image-intake";
import { publishOutput } from "@/lib/outbox";
import { baseName, downloadBlob } from "@/lib/output";
import { createWorkerClient, type WorkerError } from "@/lib/worker-client";
import { useT } from "@/lib/i18n/client";

const MAX = 50 * 1024 * 1024;
type Fmt = "image/jpeg" | "image/webp" | "image/png";
const EXT: Record<Fmt, string> = { "image/jpeg": "jpg", "image/webp": "webp", "image/png": "png" };
type Out = { blob: Blob; width: number; height: number; originalWidth: number; originalHeight: number };

function useObjectUrl(blob: Blob | null) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url;
}

export default function ImageCompressor() {
  const tr = useT();
  const toast = useToast();
  const client = useMemo(() => createWorkerClient(() => new Worker(new URL("../workers/image.worker.ts", import.meta.url), { type: "module" })), []);
  const [file, setFile] = useState<File | null>(null);
  const [fmt, setFmt] = useState<Fmt>("image/webp");
  const [quality, setQuality] = useState(75);
  const [maxWidth, setMaxWidth] = useState("");
  const [out, setOut] = useState<Out | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  const beforeUrl = useObjectUrl(file);
  const afterUrl = useObjectUrl(out?.blob ?? null);

  // Load the worker up front so the tool keeps working if the connection drops.
  useEffect(() => {
    client.warm();
    return () => client.cancel();
  }, [client]);

  function take(f: File) {
    if (f.size > MAX) {
      setError(tr("This image is {size}. The limit is {max}.", { size: formatBytes(f.size, tr.locale), max: formatBytes(MAX, tr.locale) }));
      return;
    }
    setError(null);
    setOut(null);
    setFile(f);
  }

  useIncoming("image-compressor", ({ files }) => {
    if (files[0]) take(files[0]);
  });

  useEffect(() => {
    publishOutput("image-compressor", out && file ? { files: [new File([out.blob], `${baseName(file.name)}-small.${EXT[fmt]}`, { type: out.blob.type })] } : null);
  }, [out, file, fmt]);

  // Re-encode whenever the file or a setting changes, debounced so the slider stays smooth.
  useEffect(() => {
    if (!file) return;
    const width = maxWidth ? Math.max(16, Number(maxWidth)) : null;
    // Keep one worker alive (restarting it would need the network) and ignore
    // answers to settings the user has already moved past.
    const t = setTimeout(async () => {
      const mine = ++seq.current;
      setBusy(true);
      try {
        const r = await client.call<Out>("encode", { file, type: fmt, quality, maxWidth: width });
        if (mine !== seq.current) return;
        setOut(r);
        setError(null);
      } catch (e) {
        if (mine !== seq.current) return;
        const err = e as WorkerError;
        if (err.code !== "cancelled") {
          setError(err.message);
          setOut(null);
        }
      } finally {
        if (mine === seq.current) setBusy(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [file, fmt, quality, maxWidth, client]);

  if (!file) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone
          title={tr("Drop a photo to make it smaller")}
          accept={IMAGE_ACCEPT}
          acceptLabel={`${IMAGE_LABEL} · ${tr("up to 50 MB")}`}
          onFiles={(f) => take(f[0])}
          onSample={async () => {
            const b = await client.call<Blob>("sample", null);
            take(new File([b], "sample-photo.png", { type: "image/png" }));
          }}
          sampleLabel={tr("Try a sample photo")}
        />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const saved = out ? 1 - out.blob.size / file.size : 0;
  const bigger = out && out.blob.size >= file.size;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label={tr("Save as")}>
          {({ id }) => (
            <Select id={id} value={fmt} onChange={(e) => setFmt(e.target.value as Fmt)}>
              <option value="image/webp">{tr("WebP (smallest)")}</option>
              <option value="image/jpeg">{tr("JPEG (works everywhere)")}</option>
              <option value="image/png">{tr("PNG (lossless)")}</option>
            </Select>
          )}
        </Field>
        <Slider label={tr("Quality")} value={quality} min={10} max={100} format={(v) => `${v}%`} disabled={fmt === "image/png"} onChange={(e) => setQuality(Number(e.target.value))} />
        <Field label={tr("Maximum width")} hint={out ? tr("Original is {w} × {h} px", { w: out.originalWidth, h: out.originalHeight }) : tr("Leave empty to keep the size")}>
          {({ id, describedBy }) => (
            <Input id={id} inputMode="numeric" placeholder={tr("e.g. 1600")} value={maxWidth} aria-describedby={describedBy} onChange={(e) => setMaxWidth(e.target.value.replace(/\D/g, "").slice(0, 5))} />
          )}
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <figure className="flex flex-col gap-2">
          <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-border bg-surface-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
            {beforeUrl && <img src={beforeUrl} alt={tr("Original: {name}", { name: file.name })} className="max-h-full max-w-full object-contain" />}
          </div>
          <figcaption className="flex items-center justify-between text-sm">
            <span className="truncate font-semibold" title={file.name}>{tr("Original")}</span>
            <span className="text-muted tabular-nums">{formatBytes(file.size, tr.locale)}</span>
          </figcaption>
        </figure>
        <figure className="flex flex-col gap-2">
          <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-border bg-surface-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
            {afterUrl && <img src={afterUrl} alt={tr("Compressed preview")} className="max-h-full max-w-full object-contain" />}
            {busy && (
              <div className="absolute inset-x-4 bottom-4">
                <ProgressBar label={tr("Compressing")} />
              </div>
            )}
          </div>
          <figcaption className="flex items-center justify-between text-sm">
            <span className="font-semibold">
              {tr("New {format}", { format: EXT[fmt].toUpperCase() })}
              {out && ` · ${out.width} × ${out.height}`}
            </span>
            <span className="flex items-center gap-2 tabular-nums">
              {out && <span className="text-muted">{formatBytes(out.blob.size, tr.locale)}</span>}
              {out && !bigger && <Badge tone="success">−{Math.round(saved * 100)}%</Badge>}
              {bigger && <Badge tone="danger">{tr("larger")}</Badge>}
            </span>
          </figcaption>
        </figure>
      </div>

      {bigger && (
        <StatusBar tone="error">
          {tr("The new file is not smaller than the original.")}{" "}{fmt === "image/png" ? tr("PNG ignores quality: try WebP or JPEG.") : tr("Lower the quality or set a maximum width.")}
        </StatusBar>
      )}
      {error && <StatusBar tone="error">{error}</StatusBar>}

      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          disabled={!out || busy}
          icon={<Download className="size-4" aria-hidden="true" />}
          onClick={() => {
            if (!out) return;
            downloadBlob(out.blob, `${baseName(file.name)}-small.${EXT[fmt]}`);
            toast(tr("Image downloaded"));
          }}
        >
          {out ? tr("Download {name}", { name: formatBytes(out.blob.size, tr.locale) }) : tr("Download")}
        </Button>
        <Button variant="ghost" icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { seq.current++; setFile(null); setOut(null); setError(null); }}>
          {tr("Choose another image")}</Button>
      </div>
    </div>
  );
}
