"use client";

import { Copy } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { IconButton } from "@/components/ui/button";
import { useToast } from "@/components/ui/feedback";
import { Field, Textarea } from "@/components/ui/forms";
import { useIncoming } from "@/lib/incoming";
import { publishOutput } from "@/lib/outbox";
import { copyText } from "@/lib/output";
import { CASES, changeCase, type CaseKind } from "@/lib/convert";
import { msg } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";

const LABELS: Record<CaseKind, string> = {
  upper: msg("UPPERCASE"),
  lower: msg("lowercase"),
  title: msg("Title Case"),
  sentence: msg("Sentence case"),
  camel: "camelCase",
  pascal: "PascalCase",
  snake: "snake_case",
  kebab: "kebab-case",
  constant: "CONSTANT_CASE",
  dot: "dot.case",
};

export default function CaseConverter() {
  const tr = useT();
  const toast = useToast();
  const [text, setText] = useState("Monthly sales report for the Paris shop");
  const deferred = useDeferredValue(text);
  const all = useMemo(() => CASES.map((k) => [k, changeCase(deferred, k)] as const), [deferred]);

  useIncoming("case-converter", ({ text: t, files }) => {
    if (t) setText(t);
    else if (files[0]) void files[0].text().then(setText);
  });
  useEffect(() => {
    const first = all[0][1];
    publishOutput("case-converter", deferred.trim() && first.ok ? { text: first.output } : null);
  }, [all, deferred]);

  return (
    <div className="flex flex-col gap-4">
      <Field label={tr("Your text")} hint={tr("Each line is converted on its own.")}>
        {({ id, describedBy }) => <Textarea id={id} rows={4} value={text} aria-describedby={describedBy} placeholder={tr("Type or paste text.")} onChange={(e) => setText(e.target.value)} />}
      </Field>
      <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {all.map(([k, r]) => {
          const value = r.ok ? r.output : "";
          // Programming styles keep their own names, which read the same in every language.
          const label = k === "upper" || k === "lower" || k === "title" || k === "sentence" ? tr(LABELS[k]) : LABELS[k];
          return (
            <li key={k} className="flex min-w-0 items-start gap-2 rounded-md border border-border bg-surface px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-muted">{label}</p>
                <p className="font-mono text-sm break-words whitespace-pre-wrap">{value || <span className="text-muted">—</span>}</p>
              </div>
              <IconButton
                aria-label={tr("Copy {name}", { name: label })}
                disabled={!value}
                onClick={async () => {
                  const ok = await copyText(value);
                  toast(ok ? tr("Copied to clipboard") : tr("Your browser blocked copying."), ok ? "success" : "error");
                }}
              >
                <Copy className="size-4" aria-hidden="true" />
              </IconButton>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
