"use client";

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
const DELIM_NAME: Record<Delimiter, string> = { ",": "commas", ";": "semicolons", "\t": "tabs", "|": "pipes" };

export default function CsvJson() {
  const toast = useToast();
  const [dir, setDir] = useState<Dir>("csv2json");
  const [input, setInput] = useState(EXAMPLE_CSV);
  const [delim, setDelim] = useState<Delimiter | "auto">("auto");
  const [header, setHeader] = useState(true);
  const [types, setTypes] = useState(true);
  const fileInput = useRef<HTMLInputElement>(null);
  const deferred = useDeferredValue(input);

  const result = useMemo(() => {
    if (!deferred.trim()) return { ok: false as const, message: dir === "csv2json" ? "Paste CSV to start." : "Paste a JSON array to start." };
    if (dir === "csv2json") {
      const r = csvToJson(deferred, { delimiter: delim === "auto" ? undefined : delim, header, types });
      return r.ok ? { ok: true as const, output: JSON.stringify(r.value, null, 2), info: `${r.rows} row${r.rows === 1 ? "" : "s"}, split on ${DELIM_NAME[r.delimiter]}` } : r;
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
            legend="Direction"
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
          Swap: use the result as input
        </Button>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <div className="w-full sm:w-48">
          <Field label="Separator">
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
            <Checkbox label="First row is headers" checked={header} onChange={(e) => setHeader(e.target.checked)} />
            <Checkbox label="Turn numbers and true/false into values" checked={types} onChange={(e) => setTypes(e.target.checked)} />
          </>
        )}
        <Button className="sm:ml-auto" variant="secondary" icon={<FileUp className="size-4" aria-hidden="true" />} onClick={() => fileInput.current?.click()}>
          Open file
        </Button>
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
        <Field label="Result">
          {({ id }) => <Textarea id={id} mono rows={14} readOnly value={result.ok ? result.output : ""} placeholder="The converted data shows up here." />}
        </Field>
      </div>
      {result.ok ? (
        <StatusBar tone="success">{result.info} · {formatBytes(new Blob([result.output]).size)}</StatusBar>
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
            toast(ok ? "Copied to clipboard" : "Your browser blocked copying.", ok ? "success" : "error");
          }}
        >
          Copy
        </Button>
        <Button variant="secondary" disabled={!result.ok} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => result.ok && downloadBlob(new Blob([result.output], { type: outType }), outName)}>
          Download {outName}
        </Button>
      </div>
    </div>
  );
}
