"use client";

import { Download, Eye, EyeOff, Lock, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Checkbox, Field, Input } from "@/components/ui/forms";
import { usePdfFile } from "@/components/pages/pdf-intake";
import { PdfSummary } from "@/components/pages/pdf-summary";
import { createQpdf, type ProtectIn } from "@/lib/qpdf";
import { baseName, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";
import type { WorkerError } from "@/lib/worker-client";

/** A password field with a show/hide button. */
export function PasswordField({ label, hint, value, onChange, error, autoComplete = "new-password" }: { label: string; hint?: string; value: string; onChange: (v: string) => void; error?: string; autoComplete?: string }) {
  const tr = useT();
  const [shown, setShown] = useState(false);
  return (
    <Field label={label} hint={hint} error={error}>
      {({ id, describedBy, invalid }) => (
        <div className="flex gap-1.5">
          <Input id={id} type={shown ? "text" : "password"} autoComplete={autoComplete} spellCheck={false} value={value} aria-describedby={describedBy} aria-invalid={invalid || undefined} onChange={(e) => onChange(e.target.value)} />
          <IconButton aria-label={shown ? tr("Hide the password") : tr("Show the password")} aria-pressed={shown} onClick={() => setShown(!shown)}>
            {shown ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
          </IconButton>
        </div>
      )}
    </Field>
  );
}

export default function ProtectPdf() {
  const tr = useT();
  const toast = useToast();
  const { pdf, reading, error, setError, open, sample, reset } = usePdfFile("protect-pdf");
  const qpdf = useMemo(() => createQpdf(), []);
  const [user, setUser] = useState("");
  const [again, setAgain] = useState("");
  const [owner, setOwner] = useState("");
  const [perms, setPerms] = useState({ print: true, copy: true, edit: false });
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null);

  useEffect(() => () => qpdf.cancel(), [qpdf]);
  useEffect(() => {
    publishOutput("protect-pdf", result ? { files: [new File([result.blob], result.name, { type: "application/pdf" })] } : null);
  }, [result]);

  const [seen, setSeen] = useState<File | null>(null);
  if (pdf && pdf.file !== seen) {
    setSeen(pdf.file);
    setResult(null);
  }

  if (reading) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-border px-6 py-16 text-sm text-secondary">
        <p>{tr("Reading the PDF…")}</p>
        <div className="w-48"><ProgressBar label={tr("Reading the PDF")} /></div>
      </div>
    );
  }

  if (!pdf) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone title={tr("Drop a PDF to protect")} accept={[".pdf", "application/pdf"]} acceptLabel={tr("One PDF · up to 200 MB")} onFiles={(f) => void open(f[0])} onSample={() => void sample(2, tr("Sample contract"))} sampleLabel={tr("Try a 2-page sample")} />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const userError = tried && user.length < 4 ? tr("Use at least 4 characters. A longer password is much harder to guess.") : undefined;
  const againError = tried && again !== user ? tr("The two passwords don't match.") : undefined;
  const ownerError = tried && owner && owner === user ? tr("Use a different password from the one that opens the file, or leave it empty.") : undefined;
  const change = (fn: () => void) => { fn(); setResult(null); };

  async function save() {
    if (!pdf) return;
    setTried(true);
    if (user.length < 4 || again !== user || (owner && owner === user)) return;
    setBusy(true);
    setError(null);
    try {
      const bytes = await pdf.file.arrayBuffer();
      const payload: ProtectIn = { bytes, user, owner, ...perms };
      const out = await qpdf.call<Uint8Array>("protect", payload, { transfer: [bytes] });
      const res = { blob: new Blob([out as BlobPart], { type: "application/pdf" }), name: `${baseName(pdf.file.name)}-protected.pdf` };
      setResult(res);
      downloadBlob(res.blob, res.name);
      toast(tr("PDF downloaded"));
    } catch (e) {
      const err = e as WorkerError;
      if (err.code !== "cancelled") setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <PdfSummary
        name={pdf.file.name}
        size={pdf.file.size}
        pages={pdf.pages}
        action={<Button size="sm" variant="ghost" disabled={busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setResult(null); reset(); }}>{tr("Choose another PDF")}</Button>}
      />
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <PasswordField label={tr("Password to open the file")} value={user} onChange={(v) => change(() => setUser(v))} error={userError} />
          <PasswordField label={tr("Type it again")} value={again} onChange={(v) => change(() => setAgain(v))} error={againError} />
        </div>
        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-1.5 text-sm font-semibold text-text">{tr("What people who open it can do")}</legend>
          <Checkbox label={tr("Print it")} checked={perms.print} onChange={(e) => change(() => setPerms({ ...perms, print: e.target.checked }))} />
          <Checkbox label={tr("Copy its text and images")} checked={perms.copy} onChange={(e) => change(() => setPerms({ ...perms, copy: e.target.checked }))} />
          <Checkbox label={tr("Change it (edit, comment, fill in, reorder pages)")} checked={perms.edit} onChange={(e) => change(() => setPerms({ ...perms, edit: e.target.checked }))} />
        </fieldset>
        <PasswordField
          label={tr("Owner password (optional)")}
          hint={tr("Lets you lift these limits later. Left empty, a random one is used and the limits stay for good.")}
          value={owner}
          onChange={(v) => change(() => setOwner(v))}
          error={ownerError}
        />
        <div aria-live="polite" className="flex flex-col gap-2">
          {error ? (
            <StatusBar tone="error">{error}</StatusBar>
          ) : result ? (
            <StatusBar tone="success">{tr("Done: {size}. Saved as {name}.", { size: formatBytes(result.blob.size, tr.locale), name: result.name })}</StatusBar>
          ) : (
            <StatusBar>{tr("The file is encrypted with AES-256. Keep the password somewhere safe: nobody, not even us, can get it back.")}</StatusBar>
          )}
        </div>
        <div>
          <Button type="submit" variant="primary" loading={busy} icon={result ? <Download className="size-4" aria-hidden="true" /> : <Lock className="size-4" aria-hidden="true" />}>
            {tr("Protect and download")}
          </Button>
        </div>
      </form>
    </div>
  );
}
