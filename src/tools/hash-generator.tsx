"use client";

import { Copy, FileUp, X } from "lucide-react";
import { useDeferredValue, useEffect, useRef, useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { formatBytes } from "@/components/ui/files";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/forms";
import { Segmented } from "@/components/tools/text-transform";
import { useIncoming } from "@/lib/incoming";
import { publishOutput } from "@/lib/outbox";
import { copyText } from "@/lib/output";
import { md5, toHexString } from "@/lib/convert";
import { msg } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";

const ALGOS = ["MD5", "SHA-1", "SHA-256", "SHA-384", "SHA-512"] as const;
type Algo = (typeof ALGOS)[number];
// Web Crypto needs the whole file in memory; above this a tab may run out.
const MAX_FILE = 1024 * 1024 * 1024;

async function digest(algo: Algo, data: Uint8Array) {
  if (algo === "MD5") return md5(data);
  return toHexString(new Uint8Array(await crypto.subtle.digest(algo, data as Uint8Array<ArrayBuffer>)));
}

export default function HashGenerator() {
  const tr = useT();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<"text" | "file">("text");
  const [text, setText] = useState("Atelino");
  const [file, setFile] = useState<File | null>(null);
  const [upper, setUpper] = useState(false);
  const [expected, setExpected] = useState("");
  const [hashes, setHashes] = useState<Partial<Record<Algo, string>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const deferred = useDeferredValue(text);

  useIncoming("hash-generator", ({ text: t, files }) => {
    if (files[0]) {
      setSource("file");
      setFile(files[0]);
    } else if (t) setText(t);
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setError("");
      let data: Uint8Array;
      if (source === "file") {
        if (!file) return setHashes({});
        if (file.size > MAX_FILE) {
          setHashes({});
          return setError(msg("This file is over 1 GB, too large to hash in a browser tab."));
        }
        setBusy(true);
        data = new Uint8Array(await file.arrayBuffer());
      } else data = new TextEncoder().encode(deferred);
      const out: Partial<Record<Algo, string>> = {};
      for (const a of ALGOS) out[a] = await digest(a, data);
      if (!cancelled) {
        setHashes(out);
        setBusy(false);
      }
    })().catch(() => {
      if (!cancelled) {
        setBusy(false);
        setError(msg("This file couldn't be read."));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [source, file, deferred]);

  const hasInput = source === "file" ? !!file : deferred !== "";
  useEffect(() => {
    publishOutput("hash-generator", hasInput && hashes["SHA-256"] ? { text: hashes["SHA-256"] } : null);
  }, [hashes, hasInput]);

  const want = expected.trim().toLowerCase().replace(/^.*?([0-9a-f]{32,128}).*$/, "$1");
  const match = want ? ALGOS.find((a) => hashes[a] === want) : undefined;
  const show = (h: string) => (upper ? h.toUpperCase() : h);

  return (
    <div className="flex flex-col gap-4">
      <Segmented label={tr("Hash")} value={source} onChange={setSource} options={[{ value: "text", label: tr("Text") }, { value: "file", label: tr("A file") }]} />
      {source === "text" ? (
        <Field label={tr("Text")} hint={tr("Hashed exactly as typed, as UTF-8. A space or line break at the end changes the result.")}>
          {({ id, describedBy }) => <Textarea id={id} mono rows={5} value={text} aria-describedby={describedBy} onChange={(e) => setText(e.target.value)} />}
        </Field>
      ) : (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border-2 border-dashed border-border px-4 py-5">
          <Button variant="secondary" icon={<FileUp className="size-4" aria-hidden="true" />} onClick={() => fileInput.current?.click()}>{file ? tr("Choose another file") : tr("Choose a file")}</Button>
          <input ref={fileInput} type="file" hidden aria-label={tr("Choose a file")} onChange={(e) => { const f = e.target.files?.[0]; if (f) setFile(f); e.target.value = ""; }} />
          {file ? (
            <p className="flex min-w-0 items-center gap-2 text-sm">
              <span className="truncate font-semibold">{file.name}</span>
              <span className="text-muted">{formatBytes(file.size, tr.locale)}</span>
              <IconButton size="sm" aria-label={tr("Remove {name}", { name: file.name })} onClick={() => setFile(null)}><X className="size-4" aria-hidden="true" /></IconButton>
            </p>
          ) : (
            <p className="text-sm text-muted">{tr("Read on your device: the file is never uploaded.")}</p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1 basis-72">
          <Field label={tr("Compare with (optional)")} hint={tr("Paste the checksum published with a download.")}>
            {({ id, describedBy }) => <Input id={id} className="font-mono" value={expected} aria-describedby={describedBy} onChange={(e) => setExpected(e.target.value)} />}
          </Field>
        </div>
        <Checkbox className="pb-7" label={tr("Uppercase")} checked={upper} onChange={(e) => setUpper(e.target.checked)} />
      </div>

      <div aria-live="polite">
        {error ? (
          <StatusBar tone="error">{tr(error)}</StatusBar>
        ) : busy ? (
          <StatusBar>{tr("Hashing…")}</StatusBar>
        ) : want && hasInput ? (
          match ? <StatusBar tone="success">{tr("Match: this is the {algo} of your input.", { algo: match })}</StatusBar> : <StatusBar tone="error">{tr("No match with any of the hashes below.")}</StatusBar>
        ) : null}
      </div>

      {hasInput && !error && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{tr("Hashes")}</caption>
            <tbody>
              {ALGOS.map((a) => (
                <tr key={a} className="odd:bg-surface even:bg-surface-2">
                  <th scope="row" className="w-32 px-4 py-2 align-top font-semibold">
                    <span className="flex flex-col items-start gap-1">
                      {a}
                      {(a === "MD5" || a === "SHA-1") && <Badge tone="neutral">{tr("Not for security")}</Badge>}
                      {match === a && <Badge tone="success">{tr("Match")}</Badge>}
                    </span>
                  </th>
                  <td className="px-4 py-2 font-mono break-all text-secondary">{hashes[a] ? show(hashes[a]!) : "…"}</td>
                  <td className="w-12 px-2 py-1 text-right align-top">
                    <IconButton size="sm" disabled={!hashes[a]} aria-label={tr("Copy {name}", { name: a })} onClick={async () => {
                      const ok = await copyText(show(hashes[a] ?? ""));
                      toast(ok ? tr("Copied to clipboard") : tr("Your browser blocked copying."), ok ? "success" : "error");
                    }}>
                      <Copy className="size-4" aria-hidden="true" />
                    </IconButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
