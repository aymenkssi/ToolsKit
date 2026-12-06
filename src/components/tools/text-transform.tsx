"use client";

// The common shape of the small text tools: options, input on the left, result
// on the right, Copy / Download / Swap, and a status line. Each tool keeps its
// own input state so it can fill or swap it.

import { ArrowLeftRight, Copy, Download, FileUp } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { Field, Textarea } from "@/components/ui/forms";
import { useIncoming } from "@/lib/incoming";
import { publishOutput } from "@/lib/outbox";
import { copyText, downloadBlob } from "@/lib/output";
import { useT } from "@/lib/i18n/client";
import { intlLocale } from "@/lib/i18n";
import type { Result } from "@/lib/convert";

type Props = {
  slug: string;
  input: string;
  setInput: (v: string) => void;
  run: (input: string) => Result;
  inputLabel: string;
  outputLabel: string;
  placeholder?: string;
  outputPlaceholder?: string;
  /** Options shown above the two boxes. */
  controls?: ReactNode;
  /** Status when the result is fine; defaults to a character count. */
  success?: (output: string, input: string) => ReactNode;
  /** Moves the result into the input (and lets the tool flip its direction). */
  onSwap?: (output: string) => void;
  download?: { name: string; type: string };
  accept?: string;
  mono?: boolean;
  /** Anything to show under the status line, such as a table of URL parts. */
  children?: (input: string, result: Result) => ReactNode;
};

export function TextTransform({
  slug, input, setInput, run, inputLabel, outputLabel, placeholder, outputPlaceholder, controls, success, onSwap, download, accept, mono = true, children,
}: Props) {
  const tr = useT();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const deferred = useDeferredValue(input);
  const result = useMemo(() => run(deferred), [run, deferred]);
  const output = result.ok ? result.output : "";

  useIncoming(slug, ({ text, files }) => {
    if (text) setInput(text);
    else if (files[0]) void files[0].text().then(setInput);
  });

  useEffect(() => {
    publishOutput(slug, result.ok && deferred.trim() ? { text: result.output } : null);
  }, [slug, result, deferred]);

  async function copy() {
    const ok = await copyText(output);
    toast(ok ? tr("Copied to clipboard") : tr("Your browser blocked copying. Select the result and copy it."), ok ? "success" : "error");
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        {controls}
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          {accept !== undefined && (
            <>
              <Button variant="secondary" icon={<FileUp className="size-4" aria-hidden="true" />} onClick={() => fileInput.current?.click()}>{tr("Open file")}</Button>
              <input
                ref={fileInput}
                type="file"
                hidden
                accept={accept}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setInput(await f.text());
                  e.target.value = "";
                }}
              />
            </>
          )}
          {onSwap && (
            <Button variant="secondary" disabled={!result.ok || !output} icon={<ArrowLeftRight className="size-4" aria-hidden="true" />} onClick={() => onSwap(output)}>{tr("Swap")}</Button>
          )}
          <Button variant="primary" disabled={!output} icon={<Copy className="size-4" aria-hidden="true" />} onClick={copy}>{tr("Copy")}</Button>
          {download && (
            <Button variant="secondary" disabled={!output} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => downloadBlob(new Blob([output], { type: download.type }), download.name)}>{tr("Download")}</Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Field label={inputLabel}>
          {({ id }) => (
            <Textarea id={id} mono={mono} rows={14} value={input} placeholder={placeholder} aria-invalid={!result.ok && input.trim() !== "" ? true : undefined} onChange={(e) => setInput(e.target.value)} />
          )}
        </Field>
        <Field label={outputLabel}>
          {({ id }) => <Textarea id={id} mono={mono} rows={14} readOnly value={output} placeholder={outputPlaceholder ?? tr("The result shows up here.")} />}
        </Field>
      </div>

      <div aria-live="polite">
        {!result.ok ? (
          input.trim() ? <StatusBar tone="error">{tr(result.message, result.vars)}</StatusBar> : <StatusBar>{tr("Type or paste something to start.")}</StatusBar>
        ) : !input.trim() ? (
          <StatusBar>{tr("Type or paste something to start.")}</StatusBar>
        ) : (
          <StatusBar tone="success">{success ? success(output, deferred) : tr("{n} characters", { n: [...output].length.toLocaleString(intlLocale(tr.locale)) })}</StatusBar>
        )}
      </div>
      {children?.(deferred, result)}
    </div>
  );
}

/** A two-button switch for direction or mode, drawn like a segmented control. */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold text-text">{label}</legend>
      <div className="inline-flex rounded-md border border-border-input bg-surface-2 p-0.5">
        {options.map((o) => (
          <label
            key={o.value}
            className={
              "cursor-pointer rounded px-3 py-1.5 text-sm font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus " +
              (value === o.value ? "bg-surface text-text shadow-card" : "text-secondary hover:text-text")
            }
          >
            <input type="radio" className="sr-only" name={label} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
