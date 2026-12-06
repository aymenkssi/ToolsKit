"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusBar } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { PrintFrame } from "@/components/pages/print-frame";
import { useIncoming } from "@/lib/incoming";
import { baseName } from "@/lib/output";
import { useT } from "@/lib/i18n/client";

const MAX = 100 * 1024 * 1024;

/** Lays out a .docx in the frame's document with docx-preview, page by page. */
async function renderDocx(file: File, doc: Document) {
  const { renderAsync } = await import("docx-preview");
  const style = doc.createElement("div");
  const body = doc.createElement("div");
  doc.head.append(style);
  doc.body.append(body);
  await renderAsync(file, body, style, {
    inWrapper: true,
    breakPages: true,
    ignoreFonts: true,
    renderAltChunks: false,
    renderComments: false,
    renderChanges: false,
    useBase64URL: true,
    experimental: true,
  });
  // Links stay as text: nothing in the preview should lead anywhere.
  doc.querySelectorAll("a[href]").forEach((a) => a.removeAttribute("href"));
  // Print each Word page on one sheet of its own size, without the preview's grey margins.
  const first = doc.querySelector<HTMLElement>("section.docx");
  const size = first ? `${first.style.width || "210mm"} ${first.style.minHeight || "297mm"}` : "A4";
  const print = doc.createElement("style");
  print.textContent = `
    body { margin: 0; }
    @page { size: ${size}; margin: 0; }
    @media print {
      .docx-wrapper { background: none !important; padding: 0 !important; display: block !important; }
      .docx-wrapper > section.docx { margin: 0 !important; box-shadow: none !important; break-after: page; }
      .docx-wrapper > section.docx:last-child { break-after: auto; }
    }`;
  doc.head.append(print);
}

export default function WordToPdf() {
  const tr = useT();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  function take(f: File) {
    setError(null);
    if (f.size > MAX) {
      setError(tr("This file is {size}. The limit is {max}.", { size: formatBytes(f.size, tr.locale), max: formatBytes(MAX, tr.locale) }));
      return;
    }
    if (!/\.docx$/i.test(f.name)) {
      setError(tr("Only .docx files can be opened. Save an older .doc as .docx in Word first."));
      return;
    }
    setFile(f);
  }

  useIncoming("word-to-pdf", ({ files }) => { if (files[0]) take(files[0]); });

  if (!file) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone title={tr("Drop a Word document")} accept={[".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]} acceptLabel={tr("One .docx · up to 100 MB")} onFiles={(f) => take(f[0])} />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-md border border-border bg-surface px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold" title={file.name}>{file.name}</p>
          <p className="text-xs text-muted">{formatBytes(file.size, tr.locale)}</p>
        </div>
        <Button size="sm" variant="ghost" icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => setFile(null)}>{tr("Choose another file")}</Button>
      </div>
      <PrintFrame build={(doc) => renderDocx(file, doc)} buildKey={`${file.name}-${file.size}-${file.lastModified}`} title={baseName(file.name)} label={tr("Preview of the document")} />
    </div>
  );
}
