"use client";

import { Download, RotateCcw, Unlock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { PdfSummary } from "@/components/pages/pdf-summary";
import { createQpdf } from "@/lib/qpdf";
import { useIncoming } from "@/lib/incoming";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { createWorkerClient, type WorkerError } from "@/lib/worker-client";
import { useT } from "@/lib/i18n/client";
import { PasswordField } from "./protect-pdf";

const MAX = 200 * 1024 * 1024;
const SAMPLE_PASSWORD = "atelino";

export default function UnlockPdf() {
  const tr = useT();
  const toast = useToast();
  const qpdf = useMemo(() => createQpdf(), []);
  const [file, setFile] = useState<File | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string; hadPassword: boolean } | null>(null);

  useEffect(() => () => qpdf.cancel(), [qpdf]);
  useEffect(() => {
    publishOutput("unlock-pdf", result ? { files: [new File([result.blob], result.name, { type: "application/pdf" })] } : null);
  }, [result]);

  async function unlock(f: File, pw: string) {
    setBusy(true);
    setError(null);
    try {
      const bytes = await f.arrayBuffer();
      const out = await qpdf.call<Uint8Array>("unlock", { bytes, password: pw }, { transfer: [bytes] });
      const res = { blob: new Blob([out as BlobPart], { type: "application/pdf" }), name: `${baseName(f.name)}-unlocked.pdf`, hadPassword: !!pw };
      setResult(res);
      setNeedsPassword(false);
      downloadBlob(res.blob, res.name);
      toast(tr("PDF downloaded"));
    } catch (e) {
      const err = e as WorkerError;
      if (err.code === "password") {
        setNeedsPassword(true);
        if (pw) setError(err.message);
      } else if (err.code !== "cancelled") setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function take(f: File) {
    setResult(null);
    setPassword("");
    setNeedsPassword(false);
    setError(null);
    if (f.size > MAX) {
      setError(tr("This PDF is {size}. The limit is {max}.", { size: formatBytes(f.size, tr.locale), max: formatBytes(MAX, tr.locale) }));
      return;
    }
    setFile(f);
    // Many files only carry limits (no printing, no copying) and open without a password: try that first.
    void unlock(f, "");
  }

  useIncoming("unlock-pdf", ({ files }) => {
    const f = files.find((x) => x.type === "application/pdf" || x.name.toLowerCase().endsWith(".pdf"));
    if (f) take(f);
  });

  async function sample() {
    const pdfWorker = createWorkerClient(() => new Worker(new URL("../workers/pdf.worker.ts", import.meta.url), { type: "module" }));
    try {
      const plain = await pdfWorker.call<Uint8Array>("sample", { pages: 2, title: tr("Locked sample") });
      const locked = await qpdf.call<Uint8Array>("protect", { bytes: plain.buffer, user: SAMPLE_PASSWORD, owner: "", print: true, copy: true, edit: true }, { transfer: [plain.buffer] });
      take(new File([locked as BlobPart], "locked-sample.pdf", { type: "application/pdf" }));
    } finally {
      pdfWorker.cancel();
    }
  }

  if (!file) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone title={tr("Drop a password-protected PDF")} accept={[".pdf", "application/pdf"]} acceptLabel={tr("One PDF · up to 200 MB")} onFiles={(f) => take(f[0])} onSample={() => void sample()} sampleLabel={tr("Try a locked sample (password: {pw})", { pw: SAMPLE_PASSWORD })} />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <PdfSummary
        name={file.name}
        size={file.size}
        action={<Button size="sm" variant="ghost" disabled={busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setFile(null); setResult(null); setError(null); }}>{tr("Choose another PDF")}</Button>}
      />
      {busy && !needsPassword && <ProgressBar label={tr("Opening the PDF")} />}
      {needsPassword && (
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (password) void unlock(file, password); }}>
          <StatusBar>{tr("This PDF asks for a password to open. Type it to save a copy without it.")}</StatusBar>
          <div className="max-w-md">
            <PasswordField label={tr("Password of the PDF")} autoComplete="off" value={password} onChange={(v) => { setPassword(v); setError(null); }} error={error ?? undefined} />
          </div>
          <div>
            <Button type="submit" variant="primary" loading={busy} disabled={!password} icon={<Unlock className="size-4" aria-hidden="true" />}>{tr("Unlock and download")}</Button>
          </div>
        </form>
      )}
      <div aria-live="polite">
        {error && !needsPassword && <StatusBar tone="error">{error}</StatusBar>}
        {result && (
          <StatusBar tone="success">
            {tr("Done: {size}. Saved as {name}.", { size: formatBytes(result.blob.size, tr.locale), name: result.name })}{" "}
            {result.hadPassword ? tr("The copy opens without a password.") : tr("This file had no password to open it; any limits on printing, copying or editing are gone from the copy.")}
          </StatusBar>
        )}
      </div>
      {result && (
        <div>
          <Button variant="secondary" icon={<Download className="size-4" aria-hidden="true" />} onClick={() => downloadBlob(result.blob, result.name)}>{tr("Download again")}</Button>
        </div>
      )}
    </div>
  );
}
