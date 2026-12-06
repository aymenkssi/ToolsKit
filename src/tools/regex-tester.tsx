"use client";

import { trackToolUse } from "@/lib/track";

import { msg } from "@/lib/i18n";
import { Fragment, useEffect, useMemo, useState } from "react";
import { StatusBar } from "@/components/ui/feedback";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/forms";
import { useIncoming } from "@/lib/incoming";
import { createWorkerClient, type WorkerError } from "@/lib/worker-client";
import type { RegexMatch } from "@/workers/regex.worker";
import { useT } from "@/lib/i18n/client";

const FLAGS = [
  { f: "g", label: msg("All matches"), hint: msg("g · not just the first") },
  { f: "i", label: msg("Ignore case"), hint: msg("i · A matches a") },
  { f: "m", label: msg("Multiline"), hint: msg("m · ^ and $ match each line") },
  { f: "s", label: msg("Dot matches newlines"), hint: msg("s") },
  { f: "u", label: msg("Unicode"), hint: msg("u · emoji and \\p{…} classes") },
];
const TIMEOUT = 1500;
type Outcome = { key: string; matches: RegexMatch[]; capped: boolean } | { key: string; error: string };

export default function RegexTester() {
  const tr = useT();
  const client = useMemo(() => createWorkerClient(() => new Worker(new URL("../workers/regex.worker.ts", import.meta.url), { type: "module" })), []);
  const [pattern, setPattern] = useState("(\\w+)@(\\w+)\\.com");
  const [flags, setFlags] = useState("gi");
  const [text, setText] = useState(tr("Write to ada@example.com or grace@navy.com.\nNot an address: hello@localhost"));
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const key = JSON.stringify([pattern, flags, text]);

  useEffect(() => {
    client.warm();
    return () => client.cancel();
  }, [client]);

  useIncoming("regex-tester", ({ text: t, files }) => {
    if (t) setText(t);
    else if (files[0]) void files[0].text().then(setText);
  });

  useEffect(() => {
    if (!pattern) return;
    let live = true;
    const t = setTimeout(() => {
      const timer = setTimeout(() => {
        client.cancel();
        client.warm();
        if (live) setOutcome({ key, error: tr("Stopped after {s} seconds. The pattern backtracks too much on this text: look for nested repeats like (a+)+.", { s: TIMEOUT / 1000 }) });
      }, TIMEOUT);
      client.call<{ matches: RegexMatch[]; capped: boolean }>("run", { pattern, flags, text }).then(
        (r) => { clearTimeout(timer); if (live) setOutcome({ key, ...r }); },
        (e: WorkerError) => { clearTimeout(timer); if (live && e.code !== "cancelled") setOutcome({ key, error: e.message }); },
      );
    }, 150);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [pattern, flags, text, key, client]);

  const current = outcome && outcome.key === key ? outcome : null;
  const matches = useMemo(() => (current && "matches" in current ? current.matches : []), [current]);

  const pieces = useMemo(() => {
    const out: { text: string; hit: boolean }[] = [];
    let at = 0;
    for (const m of matches) {
      if (m.index > at) out.push({ text: text.slice(at, m.index), hit: false });
      if (m.text) out.push({ text: m.text, hit: true });
      at = m.index + m.text.length;
    }
    out.push({ text: text.slice(at), hit: false });
    return out;
  }, [matches, text]);

  return (
    <div className="flex flex-col gap-4">
      <Field label={tr("Pattern")} hint={tr("Write it without the surrounding slashes.")} error={current && "error" in current ? current.error : undefined}>
        {({ id, describedBy, invalid }) => (
          <div className="flex items-center gap-1 font-mono">
            <span aria-hidden="true" className="text-muted">/</span>
            <Input id={id} className="font-mono" spellCheck={false} value={pattern} aria-describedby={describedBy} aria-invalid={invalid || undefined} onChange={(e) => setPattern(e.target.value)} />
            <span aria-hidden="true" className="text-muted">/{flags}</span>
          </div>
        )}
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">{tr("Options")}</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {FLAGS.map(({ f, label, hint }) => (
            <Checkbox key={f} label={tr(label)} hint={tr(hint)} checked={flags.includes(f)} onChange={(e) => setFlags((p) => (e.target.checked ? [...new Set(p + f)].sort().join("") : p.replace(f, "")))} />
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Field label={tr("Test text")}>
          {({ id }) => <Textarea id={id} mono rows={10} value={text} onChange={(e) => { setText(e.target.value); trackToolUse("regex-tester"); }} />}
        </Field>
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="text-sm font-semibold" id="hl">{tr("Matches highlighted")}</p>
          <pre aria-labelledby="hl" className="min-h-[calc(10*1.25rem+1rem)] overflow-auto rounded-md border border-border bg-surface-2 px-3 py-2 font-mono text-[13px] leading-5 whitespace-pre-wrap break-words">
            {pieces.map((p, i) => (p.hit ? <mark key={i} className="rounded-sm bg-accent-soft text-text outline outline-1 outline-accent">{p.text}</mark> : <Fragment key={i}>{p.text}</Fragment>))}
          </pre>
        </div>
      </div>

      {!pattern ? (
        <StatusBar>{tr("Type a pattern to start.")}</StatusBar>
      ) : current && "matches" in current ? (
        <StatusBar tone={matches.length ? "success" : "neutral"}>
          {matches.length ? tr(matches.length === 1 ? "{n} match" : "{n} matches", { n: `${matches.length}${current.capped ? "+" : ""}` }) : tr("No matches")}
          {current.capped && " (showing the first 1,000)"}
        </StatusBar>
      ) : null}

      {matches.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{tr("Matches and their groups")}</caption>
            <thead className="bg-surface-2">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">#</th>
                <th scope="col" className="px-3 py-2 font-semibold">{tr("Match")}</th>
                <th scope="col" className="px-3 py-2 font-semibold">{tr("At")}</th>
                <th scope="col" className="px-3 py-2 font-semibold">{tr("Groups")}</th>
              </tr>
            </thead>
            <tbody>
              {matches.slice(0, 100).map((m, i) => (
                <tr key={i} className="border-t border-border">
                  <td className="px-3 py-2 tabular-nums text-muted">{i + 1}</td>
                  <td className="px-3 py-2 font-mono break-all">{m.text || <span className="text-muted">{tr("(empty)")}</span>}</td>
                  <td className="px-3 py-2 tabular-nums">{m.index}</td>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    {m.groups.length === 0 ? "—" : m.groups.map((g, k) => {
                      const name = Object.entries(m.named).find(([, v]) => v === g)?.[0];
                      return <span key={k} className="mr-3 inline-block">{name ?? k + 1}: {g ?? <span className="text-muted">{tr("unset")}</span>}</span>;
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
