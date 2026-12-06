"use client";

import { msg } from "@/lib/i18n";
import { ArrowLeftRight, Copy, Download, FileUp } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { formatBytes } from "@/components/ui/files";
import { Checkbox, Field, RadioCards, Select, Textarea } from "@/components/ui/forms";
import { csvToJson, jsonToCsv, type Delimiter } from "@/lib/csv";
import { useIncoming } from "@/lib/incoming";
import { copyText, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";

type Dir = "csv2json" | "json2csv";
const EXAMPLE_CSV = `name,city,joined,active
"Okafor, Ada",Lagos,2021-04-02,true
Lin Wei,"Taipei",2019-11-30,false
Søren,Aarhus,2023-01-15,true`;
const DELIMS: { value: Delimiter | "auto"; label: string }[] = [
  { value: "auto", label: "Detect" },
  { value: ",", label: "Comma ," },
  { value: ";", label: "Semicolon ;" },
  { value: "\t", label: "Tab" },
  { value: "|", label: "Pipe |" },
];
const DELIM_NAME: Record<Delimiter, string> = { ",": msg("commas"), ";": msg("semicolons"), "\t": msg("tabs"), "|": msg("pipes") };

export default function CsvJson() {
  const tr = useT();
  const toast = useToast();
  const [dir, setDir] = useState<Dir>("csv2json");
  const [input, setInput] = useState(EXAMPLE_CSV);
  const [delim, setDelim] = useState<Delimiter | "auto">("auto");
  const [header, setHeader] = useState(true);
  const [types, setTypes] = useState(true);
  const fileInput = useRef<HTMLInputElement>(null);
  const deferred = useDeferredValue(input);

  const result = useMemo(() => {
    if (!deferred.trim()) return { ok: false as const, message: dir === "csv2json" ? tr("Paste CSV to start.") : tr("Paste a JSON array to start.") };
    if (dir === "csv2json") {
      const r = csvToJson(deferred, { delimiter: delim === "auto" ? undefined : delim, header, types });
      return r.ok ? { ok: true as const, output: JSON.stringify(r.value, null, 2), info: tr(r.rows === 1 ? "{n} row, split on {delim}" : "{n} rows, split on {delim}", { n: r.rows, delim: tr(DELIM_NAME[r.delimiter]) }) } : r;
    }
    const r = jsonToCsv(deferred, delim === "auto" ? "," : delim);
    return r.ok ? { ok: true as const, output: r.output, info: `${r.rows} row${r.rows === 1 ? "" : "s"}` } : r;
  }, [deferred, dir, delim, header, types]);

  useIncoming("csv-json", ({ text, files }) => {
    const set = (t: string) => {
      setInput(t);
      setDir(t.trim().startsWith("[") || t.trim().startsWith("{") ? "json2csv" : "csv2json");
    };
    if (text) set(text);
    else if (files[0]) void files[0].text().then(set);
  });

  useEffect(() => {
    publishOutput("csv-json", result.ok && dir === "csv2json" ? { text: result.output } : null);
  }, [result, dir]);

  const outName = dir === "csv2json" ? "data.json" : "data.csv";
  const outType = dir === "csv2json" ? "application/json" : "text/csv";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full md:w-auto md:flex-1">
          <RadioCards<Dir>
            legend={tr("Direction")}
            name="dir"
            value={dir}
            onChange={(d) => setDir(d)}
            options={[
              { value: "csv2json", label: "CSV → JSON" },
              { value: "json2csv", label: "JSON → CSV" },
            ]}
          />
        </div>
        <Button
          variant="ghost"
          icon={<ArrowLeftRight className="size-4" aria-hidden="true" />}
          disabled={!result.ok}
          onClick={() => {
            if (!result.ok) return;
            setInput(result.output);
            setDir(dir === "csv2json" ? "json2csv" : "csv2json");
          }}
        >
          {tr("Swap: use the result as input")}</Button>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <div className="w-full sm:w-48">
          <Field label={tr("Separator")}>
            {({ id }) => (
              <Select id={id} value={delim} onChange={(e) => setDelim(e.target.value as Delimiter | "auto")}>
                {DELIMS.filter((d) => dir === "csv2json" || d.value !== "auto").map((d) => (
                  <option key={d.label} value={d.value}>{d.label}</option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        {dir === "csv2json" && (
          <>
            <Checkbox label={tr("First row is headers")} checked={header} onChange={(e) => setHeader(e.target.checked)} />
            <Checkbox label={tr("Turn numbers and true/false into values")} checked={types} onChange={(e) => setTypes(e.target.checked)} />
          </>
        )}
        <Button className="sm:ml-auto" variant="secondary" icon={<FileUp className="size-4" aria-hidden="true" />} onClick={() => fileInput.current?.click()}>
          {tr("Open file")}</Button>
        <input
          ref={fileInput}
          type="file"
          hidden
          accept=".csv,.tsv,.txt,.json,text/csv,application/json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) {
              const t = await f.text();
              setInput(t);
              setDir(f.name.toLowerCase().endsWith(".json") ? "json2csv" : "csv2json");
            }
            e.target.value = "";
          }}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Field label={dir === "csv2json" ? "CSV" : "JSON"}>
          {({ id }) => <Textarea id={id} mono rows={14} value={input} aria-invalid={!result.ok && input.trim() !== "" ? true : undefined} onChange={(e) => setInput(e.target.value)} />}
        </Field>
        <Field label={tr("Result")}>
          {({ id }) => <Textarea id={id} mono rows={14} readOnly value={result.ok ? result.output : ""} placeholder={tr("The converted data shows up here.")} />}
        </Field>
      </div>
      {result.ok ? (
        <StatusBar tone="success">{result.info} · {formatBytes(new Blob([result.output]).size, tr.locale)}</StatusBar>
      ) : (
        <StatusBar tone={input.trim() ? "error" : "neutral"}>{result.message}</StatusBar>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          disabled={!result.ok}
          icon={<Copy className="size-4" aria-hidden="true" />}
          onClick={async () => {
            if (!result.ok) return;
            const ok = await copyText(result.output);
            toast(ok ? tr("Copied to clipboard") : tr("Your browser blocked copying."), ok ? "success" : "error");
          }}
        >
          {tr("Copy")}</Button>
        <Button variant="secondary" disabled={!result.ok} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => result.ok && downloadBlob(new Blob([result.output], { type: outType }), outName)}>
          {tr("Download {name}", { name: outName })}
        </Button>
      </div>
    </div>
  );
}
