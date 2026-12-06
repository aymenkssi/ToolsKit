"use client";

import { useCallback, useState } from "react";
import { Checkbox, Field, Select } from "@/components/ui/forms";
import { TextTransform } from "@/components/tools/text-transform";
import { processLines, type LineOptions } from "@/lib/convert";
import { useT } from "@/lib/i18n/client";

const EXAMPLE = "banana\napple\n  cherry\nBanana\n\napple\nitem 10\nitem 2\nitem 1";

export default function LineTools() {
  const tr = useT();
  const [o, setO] = useState<LineOptions>({ trim: true, removeEmpty: true, dedupe: true, ignoreCase: false, sort: "none" });
  const [input, setInput] = useState(EXAMPLE);
  const run = useCallback((s: string) => ({ ok: true as const, output: processLines(s, o).output }), [o]);
  const set = <K extends keyof LineOptions>(k: K, v: LineOptions[K]) => setO((p) => ({ ...p, [k]: v }));
  return (
    <TextTransform
      slug="line-tools"
      input={input}
      setInput={setInput}
      run={run}
      inputLabel={tr("Lines")}
      outputLabel={tr("Result")}
      placeholder={tr("Paste a list, one item per line.")}
      accept=".txt,.csv,.log,text/plain"
      download={{ name: "lines.txt", type: "text/plain" }}
      onSwap={(out) => setInput(out)}
      success={(_, text) => {
        const { before, after, removed } = processLines(text, { ...o, sort: "none" });
        return tr("{before} lines in, {after} out ({removed} removed)", { before, after, removed });
      }}
      controls={
        <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
          <div className="w-full sm:w-56">
            <Field label={tr("Order")}>
              {({ id }) => (
                <Select id={id} value={o.sort} onChange={(e) => set("sort", e.target.value as LineOptions["sort"])}>
                  <option value="none">{tr("Keep the order")}</option>
                  <option value="az">{tr("A to Z")}</option>
                  <option value="za">{tr("Z to A")}</option>
                  <option value="natural">{tr("Natural (item 2 before item 10)")}</option>
                  <option value="length">{tr("Shortest first")}</option>
                  <option value="reverse">{tr("Reverse")}</option>
                  <option value="shuffle">{tr("Shuffle")}</option>
                </Select>
              )}
            </Field>
          </div>
          <Checkbox className="pb-2" label={tr("Remove duplicates")} checked={o.dedupe} onChange={(e) => set("dedupe", e.target.checked)} />
          <Checkbox className="pb-2" label={tr("Ignore case")} checked={o.ignoreCase} onChange={(e) => set("ignoreCase", e.target.checked)} />
          <Checkbox className="pb-2" label={tr("Trim spaces")} checked={o.trim} onChange={(e) => set("trim", e.target.checked)} />
          <Checkbox className="pb-2" label={tr("Remove empty lines")} checked={o.removeEmpty} onChange={(e) => set("removeEmpty", e.target.checked)} />
        </div>
      }
    />
  );
}
