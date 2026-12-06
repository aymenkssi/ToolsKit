"use client";

import { useT } from "@/lib/i18n/client";
import { useEffect, useMemo, useState } from "react";
import { formatBytes } from "@/components/ui/files";
import { useIncoming } from "@/lib/incoming";
import { createWorkerClient, type WorkerError } from "@/lib/worker-client";

const MAX = 200 * 1024 * 1024;
export type LoadedPdf = { file: File; pages: number };

/** One PDF in, checked by the PDF worker. Shared by Compress PDF and Split PDF. */
export function usePdfFile(slug: string) {
  const tr = useT();
  const client = useMemo(() => createWorkerClient(() => new Worker(new URL("../../workers/pdf.worker.ts", import.meta.url), { type: "module" })), []);
  const [pdf, setPdf] = useState<LoadedPdf | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    client.warm();
    return () => client.cancel();
  }, [client]);

  async function open(file: File) {
    setError(null);
    setPdf(null);
    if (file.size > MAX) {
      setError(tr("This PDF is {size}. The limit is {max}.", { size: formatBytes(file.size, tr.locale), max: formatBytes(MAX, tr.locale) }));
      return;
    }
    setReading(true);
    try {
      const buf = await file.arrayBuffer();
      const { pages } = await client.call<{ pages: number }>("inspect", buf, { transfer: [buf] });
      setPdf({ file, pages });
    } catch (e) {
      setError((e as WorkerError).message);
    } finally {
      setReading(false);
    }
  }

  async function sample(pages: number, title: string) {
    const b = await client.call<Uint8Array>("sample", { pages, title });
    await open(new File([b as BlobPart], `${title.toLowerCase().replace(/\s+/g, "-")}.pdf`, { type: "application/pdf" }));
  }

  useIncoming(slug, ({ files }) => {
    const f = files.find((x) => x.type === "application/pdf" || x.name.toLowerCase().endsWith(".pdf"));
    if (f) void open(f);
  });

  return { client, pdf, reading, error, setError, open, sample, reset: () => { setPdf(null); setError(null); } };
}
