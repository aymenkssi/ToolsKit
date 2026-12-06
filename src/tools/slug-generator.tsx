"use client";

import { useCallback, useState } from "react";
import { Checkbox, Field, Input } from "@/components/ui/forms";
import { Segmented, TextTransform } from "@/components/tools/text-transform";
import { slugify } from "@/lib/convert";
import { useT } from "@/lib/i18n/client";

export default function SlugGenerator() {
  const tr = useT();
  const [sep, setSep] = useState<"-" | "_">("-");
  const [lower, setLower] = useState(true);
  const [max, setMax] = useState(60);
  const [input, setInput] = useState("Crème brûlée : la recette facile !\n10 Tips & Tricks for Better Sleep\nStraße der Pariser Kommune");
  const run = useCallback((s: string) => slugify(s, { separator: sep, lowercase: lower, maxLength: max }), [sep, lower, max]);
  return (
    <TextTransform
      slug="slug-generator"
      input={input}
      setInput={setInput}
      run={run}
      mono={false}
      inputLabel={tr("Titles, one per line")}
      outputLabel={tr("Slugs")}
      placeholder={tr("Type a title. Each line gives its own slug.")}
      accept=".txt,.csv,text/plain"
      download={{ name: "slugs.txt", type: "text/plain" }}
      success={(out) => {
        const n = out.split("\n").filter(Boolean).length;
        return tr(n === 1 ? "{n} slug" : "{n} slugs", { n });
      }}
      controls={
        <>
          <Segmented label={tr("Separator")} value={sep} onChange={setSep} options={[{ value: "-", label: tr("Hyphen -") }, { value: "_", label: tr("Underscore _") }]} />
          <div className="w-36">
            <Field label={tr("Max length")} hint={tr("0 for no limit")}>
              {({ id, describedBy }) => <Input id={id} type="number" min={0} max={500} value={max} aria-describedby={describedBy} onChange={(e) => setMax(Math.max(0, Math.min(500, Number(e.target.value) || 0)))} />}
            </Field>
          </div>
          <Checkbox className="pb-7" label={tr("Lowercase")} checked={lower} onChange={(e) => setLower(e.target.checked)} />
        </>
      }
    />
  );
}
