"use client";

import { Copy, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/feedback";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/forms";
import { Segmented } from "@/components/tools/text-transform";
import { publishOutput } from "@/lib/outbox";
import { copyText } from "@/lib/output";
import { lorem, seeded, type LoremUnit } from "@/lib/convert";
import { trackToolUse } from "@/lib/track";
import { useT } from "@/lib/i18n/client";

const MAX: Record<LoremUnit, number> = { paragraphs: 50, sentences: 200, words: 2000 };

export default function LoremIpsum() {
  const tr = useT();
  const toast = useToast();
  const [unit, setUnit] = useState<LoremUnit>("paragraphs");
  const [count, setCount] = useState(3);
  const [classic, setClassic] = useState(true);
  const [html, setHtml] = useState(false);
  // Bumped by "Make new text": a fresh random draw with the same options.
  const [draw, setDraw] = useState(0);
  const text = useMemo(() => {
    const t = lorem(Math.min(count, MAX[unit]), unit, classic, seeded(draw * 7919 + count));
    return html && unit === "paragraphs" ? t.split("\n\n").map((p) => `<p>${p}</p>`).join("\n") : t;
  }, [unit, count, classic, html, draw]);
  useEffect(() => {
    publishOutput("lorem-ipsum", text ? { text } : null);
  }, [text]);

  const words = text ? text.replace(/<\/?p>/g, " ").trim().split(/\s+/).length : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <div className="w-28">
          <Field label={tr("How many")}>
            {({ id }) => <Input id={id} type="number" min={1} max={MAX[unit]} value={count} onChange={(e) => setCount(Math.max(1, Math.min(MAX[unit], Number(e.target.value) || 1)))} />}
          </Field>
        </div>
        <Segmented label={tr("Of")} value={unit} onChange={setUnit} options={[{ value: "paragraphs", label: tr("Paragraphs") }, { value: "sentences", label: tr("Sentences") }, { value: "words", label: tr("Words") }]} />
        <Checkbox className="pb-2" label={tr("Start with “Lorem ipsum”")} checked={classic} onChange={(e) => setClassic(e.target.checked)} />
        {unit === "paragraphs" && <Checkbox className="pb-2" label={tr("Wrap in <p> tags")} checked={html} onChange={(e) => setHtml(e.target.checked)} />}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={<RefreshCw className="size-4" aria-hidden="true" />} onClick={() => { setDraw((d) => d + 1); trackToolUse("lorem-ipsum"); }}>{tr("Make new text")}</Button>
        <Button variant="primary" icon={<Copy className="size-4" aria-hidden="true" />} onClick={async () => {
          const ok = await copyText(text);
          toast(ok ? tr("Copied to clipboard") : tr("Your browser blocked copying."), ok ? "success" : "error");
          trackToolUse("lorem-ipsum");
        }}>{tr("Copy")}</Button>
      </div>
      <Field label={tr("Placeholder text")} hint={tr("{n} words", { n: words })}>
        {({ id, describedBy }) => <Textarea id={id} rows={14} readOnly value={text} aria-describedby={describedBy} />}
      </Field>
    </div>
  );
}
