"use client";

import { trackToolUse } from "@/lib/track";

import { useDeferredValue, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/forms";
import { useIncoming } from "@/lib/incoming";
import { textStats } from "@/lib/text-tools";
import { useLocale, useT } from "@/lib/i18n/client";
import { intlLocale, type Locale } from "@/lib/i18n";

function minutes(m: number) {
  if (m === 0) return "0 min";
  if (m < 1) return `${Math.max(1, Math.round(m * 60))} sec`;
  return `${Math.round(m)} min`;
}

export default function WordCounter() {
  const tr = useT();
  const locale = useLocale();
  const [text, setText] = useState("");
  const deferred = useDeferredValue(text);
  const s = useMemo(() => textStats(deferred), [deferred]);
  const n = (v: number) => v.toLocaleString(intlLocale(locale));

  useIncoming("word-counter", ({ text: t, files }) => {
    if (t) setText(t);
    else if (files[0]) void files[0].text().then(setText);
  });

  const stats: [string, string][] = [
    [tr("Words"), n(s.words)],
    [tr("Characters"), n(s.characters)],
    [tr("Without spaces"), n(s.noSpaces)],
    [tr("Sentences"), n(s.sentences)],
    [tr("Paragraphs"), n(s.paragraphs)],
    [tr("Lines"), n(s.lines)],
    [tr("Reading time"), minutes(s.readingMinutes)],
    [tr("Speaking time"), minutes(s.speakingMinutes)],
  ];

  return (
    <div className="flex flex-col gap-4">
      <dl aria-live="polite" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-md border border-border bg-surface px-3 py-2">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="text-xl font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <Field label={tr("Your text")}>
        {({ id }) => <Textarea id={id} rows={14} value={text} placeholder={tr("Type or paste text. Counts update as you go.")} onChange={(e) => { setText(e.target.value); trackToolUse("word-counter"); }} />}
      </Field>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{tr("Most used words")}</p>
          {s.top.length ? (
            <ol className="mt-2 flex flex-wrap gap-2">
              {s.top.map(([w, c]) => (
                <li key={w} className="rounded-pill bg-surface-2 px-2.5 py-0.5 text-sm">
                  {w} <span className="text-muted tabular-nums">×{c}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-1 text-sm text-muted">{tr("Shows up once there is some text. Short words like “the” are left out.")}</p>
          )}
        </div>
        <Button variant="ghost" disabled={!text} onClick={() => setText("")}>{tr("Clear")}</Button>
      </div>
    </div>
  );
}
