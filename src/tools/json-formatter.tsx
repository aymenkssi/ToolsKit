"use client";

import { Copy, Download, FileUp } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { formatBytes } from "@/components/ui/files";
import { Field, Select, Textarea } from "@/components/ui/forms";
import { useIncoming } from "@/lib/incoming";
import { publishOutput } from "@/lib/outbox";
import { copyText, downloadBlob } from "@/lib/output";
import { locateJsonError } from "@/lib/json-locate";
import { useT } from "@/lib/i18n/client";

const EXAMPLE = `{"shop":"Corner Bakery","open":true,"hours":{"mon":"7-15","sat":"8-13"},"items":[{"name":"Sourdough","price":5.5},{"name":"Rye","price":4.75,"tags":["seeded","dark"]}]}`;

type Mode = "2" | "4" | "tab" | "min";

export type FormatResult = { ok: true; output: string } | { ok: false; message: string; line?: number; column?: number };

/** Formats JSON and reports the first error with line and column. Exported for tests. */
export function formatJson(input: string, mode: Mode): FormatResult {
  if (!input.trim()) return { ok: false, message: "Paste or type JSON to start." };
  try {
    const value = JSON.parse(input);
    const indent = mode === "min" ? undefined : mode === "tab" ? "\t" : Number(mode);
    return { ok: true, output: JSON.stringify(value, null, indent) };
  } catch (e) {
    const where = locateJsonError(input);
    if (where) return { ok: false, message: where.message, line: where.line, column: where.column };
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
}

export default function JsonFormatter() {
  const tr = useT();
  const toast = useToast();
  const [input, setInput] = useState(EXAMPLE);
  const [mode, setMode] = useState<Mode>("2");
  const fileInput = useRef<HTMLInputElement>(null);
  const deferred = useDeferredValue(input);
  const result = useMemo(() => formatJson(deferred, mode), [deferred, mode]);

  useIncoming("json-formatter", ({ text, files }) => {
    if (text) setInput(text);
    else if (files[0]) void files[0].text().then(setInput);
  });

  useEffect(() => {
    publishOutput("json-formatter", result.ok ? { text: result.output } : null);
  }, [result]);

  const lines = result.ok ? result.output.split("\n").length : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-full sm:w-64">
          <Field label={tr("Layout")}>
            {({ id }) => (
              <Select id={id} value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
                <option value="2">{tr("Indent with 2 spaces")}</option>
                <option value="4">{tr("Indent with 4 spaces")}</option>
                <option value="tab">{tr("Indent with tabs")}</option>
                <option value="min">{tr("Minify to one line")}</option>
              </Select>
            )}
          </Field>
        </div>
        <Button variant="secondary" icon={<FileUp className="size-4" aria-hidden="true" />} onClick={() => fileInput.current?.click()}>
          {tr("Open file")}</Button>
        <input
          ref={fileInput}
          type="file"
          hidden
          accept=".json,application/json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) setInput(await f.text());
            e.target.value = "";
          }}
        />
        <div className="flex gap-2 sm:ml-auto">
          <Button
            variant="primary"
            disabled={!result.ok}
            icon={<Copy className="size-4" aria-hidden="true" />}
            onClick={async () => {
              if (!result.ok) return;
              const ok = await copyText(result.output);
              toast(ok ? tr("Copied to clipboard") : tr("Your browser blocked copying. Select the result and copy it."), ok ? "success" : "error");
            }}
          >
            {tr("Copy")}</Button>
          <Button
            variant="secondary"
            disabled={!result.ok}
            icon={<Download className="size-4" aria-hidden="true" />}
            onClick={() => result.ok && downloadBlob(new Blob([result.output], { type: "application/json" }), "formatted.json")}
          >
            {tr("Download")}</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Field label={tr("Your JSON")}>
          {({ id }) => (
            <Textarea
              id={id}
              mono
              rows={16}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-invalid={!result.ok && input.trim() !== "" ? true : undefined}
              placeholder={tr("{\"paste\": \"your JSON here\"}")}
            />
          )}
        </Field>
        <Field label={tr("Result")}>
          {({ id }) => <Textarea id={id} mono rows={16} readOnly value={result.ok ? result.output : ""} placeholder={tr("The tidy version shows up here.")} />}
        </Field>
      </div>

      {result.ok ? (
        <StatusBar tone="success">
          {tr(lines === 1 ? "Valid JSON · {size} · {n} line" : "Valid JSON · {size} · {n} lines", { size: formatBytes(new Blob([result.output]).size, tr.locale), n: lines })}
        </StatusBar>
      ) : input.trim() ? (
        <StatusBar tone="error">
          {result.line ? tr("Line {line}, column {column}: ", { line: result.line, column: result.column ?? "" }) : ""}
          {tr(result.message)}
        </StatusBar>
      ) : (
        <StatusBar>{result.message}</StatusBar>
      )}
    </div>
  );
}
