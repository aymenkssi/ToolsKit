"use client";

import { useCallback, useState } from "react";
import { parse, stringify, YAMLParseError } from "yaml";
import { Segmented, TextTransform } from "@/components/tools/text-transform";
import { locateJsonError } from "@/lib/json-locate";
import { msg } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";
import type { Result } from "@/lib/convert";

type Dir = "json-yaml" | "yaml-json";

const EXAMPLE_JSON = `{"service":"web","replicas":2,"ports":[80,443],"env":{"LANG":"fr_FR.UTF-8","DEBUG":false}}`;

/** Exported for tests. */
export function convert(input: string, dir: Dir): Result {
  if (!input.trim()) return { ok: true, output: "" };
  if (dir === "json-yaml") {
    try {
      return { ok: true, output: stringify(JSON.parse(input), { indent: 2, lineWidth: 0 }) };
    } catch (e) {
      const where = locateJsonError(input);
      if (where) return { ok: false, message: msg("JSON line {line}, column {column}: {problem}"), vars: { line: where.line, column: where.column, problem: where.message } };
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    }
  }
  try {
    const value = parse(input, { maxAliasCount: 100 });
    if (value === undefined) return { ok: true, output: "" };
    return { ok: true, output: JSON.stringify(value, null, 2) };
  } catch (e) {
    if (e instanceof YAMLParseError && e.linePos) return { ok: false, message: msg("YAML line {line}, column {column}: this isn't valid YAML."), vars: { line: e.linePos[0].line, column: e.linePos[0].col } };
    return { ok: false, message: msg("This isn't valid YAML.") };
  }
}

export default function JsonYaml() {
  const tr = useT();
  const [dir, setDir] = useState<Dir>("json-yaml");
  const [input, setInput] = useState(EXAMPLE_JSON);
  const run = useCallback((s: string): Result => {
    const r = convert(s, dir);
    return r.ok || !r.vars?.problem ? r : { ...r, vars: { ...r.vars, problem: tr(String(r.vars.problem)) } };
  }, [dir, tr]);
  const toYaml = dir === "json-yaml";
  return (
    <TextTransform
      slug="json-yaml"
      input={input}
      setInput={setInput}
      run={run}
      inputLabel={toYaml ? tr("JSON") : tr("YAML")}
      outputLabel={toYaml ? tr("YAML") : tr("JSON")}
      placeholder={toYaml ? tr("Paste JSON.") : tr("Paste YAML, such as a docker-compose or CI file.")}
      accept={toYaml ? ".json,application/json" : ".yaml,.yml,text/yaml"}
      download={toYaml ? { name: "converted.yaml", type: "text/yaml" } : { name: "converted.json", type: "application/json" }}
      onSwap={(out) => {
        setInput(out);
        setDir(toYaml ? "yaml-json" : "json-yaml");
      }}
      success={(out) => tr("Converted · {n} lines", { n: out.split("\n").filter(Boolean).length })}
      controls={<Segmented label={tr("Direction")} value={dir} onChange={setDir} options={[{ value: "json-yaml", label: tr("JSON to YAML") }, { value: "yaml-json", label: tr("YAML to JSON") }]} />}
    />
  );
}
