"use client";

import { Copy } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { IconButton } from "@/components/ui/button";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { Field, Input, Select } from "@/components/ui/forms";
import { useIncoming } from "@/lib/incoming";
import { publishOutput } from "@/lib/outbox";
import { copyText } from "@/lib/output";
import { parseInBase, toBase } from "@/lib/convert";
import { msg } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";

const NAMED: [number, string][] = [[2, msg("Binary (base 2)")], [8, msg("Octal (base 8)")], [10, msg("Decimal (base 10)")], [16, msg("Hexadecimal (base 16)")]];

/** Groups digits from the right for reading: 1111 0000, ff ff. */
function grouped(s: string, size: number) {
  const neg = s.startsWith("-");
  const d = neg ? s.slice(1) : s;
  const parts: string[] = [];
  for (let i = d.length; i > 0; i -= size) parts.unshift(d.slice(Math.max(0, i - size), i));
  return (neg ? "-" : "") + parts.join(" ");
}

export default function NumberBaseConverter() {
  const tr = useT();
  const toast = useToast();
  const [input, setInput] = useState("255");
  const [from, setFrom] = useState(10);
  const [custom, setCustom] = useState(36);
  const deferred = useDeferredValue(input);
  const r = useMemo(() => parseInBase(deferred, from), [deferred, from]);

  useIncoming("number-base-converter", ({ text }) => text && setInput(text.trim()));
  useEffect(() => {
    publishOutput("number-base-converter", r.ok ? { text: toBase(r.value, 16) } : null);
  }, [r]);

  const rows: [string, string, string][] = r.ok
    ? [
        ...NAMED.map(([b, name]) => [tr(name), toBase(r.value, b), grouped(toBase(r.value, b), b === 2 ? 4 : b === 16 ? 2 : b === 10 ? 3 : 3)] as [string, string, string]),
        [tr("Base {n}", { n: custom }), toBase(r.value, custom), toBase(r.value, custom)],
      ]
    : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <Field label={tr("Number")} hint={tr("Whole numbers of any size. 0x, 0b and 0o prefixes are fine.")}>
            {({ id, describedBy }) => <Input id={id} className="font-mono" value={input} aria-describedby={describedBy} aria-invalid={!r.ok && input.trim() !== "" ? true : undefined} onChange={(e) => setInput(e.target.value)} />}
          </Field>
        </div>
        <div className="mb-5 w-full sm:w-56">
          <Field label={tr("Written in")}>
            {({ id }) => (
              <Select id={id} value={from} onChange={(e) => setFrom(Number(e.target.value))}>
                {NAMED.map(([b, name]) => <option key={b} value={b}>{tr(name)}</option>)}
                {Array.from({ length: 35 }, (_, i) => i + 2).filter((b) => ![2, 8, 10, 16].includes(b)).map((b) => <option key={b} value={b}>{tr("Base {n}", { n: b })}</option>)}
              </Select>
            )}
          </Field>
        </div>
        <div className="mb-5 w-40">
          <Field label={tr("Extra base")}>
            {({ id }) => (
              <Select id={id} value={custom} onChange={(e) => setCustom(Number(e.target.value))}>
                {Array.from({ length: 35 }, (_, i) => i + 2).map((b) => <option key={b} value={b}>{b}</option>)}
              </Select>
            )}
          </Field>
        </div>
      </div>
      <div aria-live="polite">{!r.ok && <StatusBar tone={input.trim() ? "error" : "neutral"}>{tr(r.message, r.vars)}</StatusBar>}</div>
      {r.ok && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{tr("The number in each base")}</caption>
            <tbody>
              {rows.map(([k, raw, shown]) => (
                <tr key={k} className="odd:bg-surface even:bg-surface-2">
                  <th scope="row" className="w-1/3 px-4 py-2 font-semibold">{k}</th>
                  <td className="px-4 py-2 font-mono break-all text-secondary">{shown}</td>
                  <td className="w-12 px-2 py-1 text-right">
                    <IconButton size="sm" aria-label={tr("Copy {name}", { name: k })} onClick={async () => {
                      const ok = await copyText(raw);
                      toast(ok ? tr("Copied to clipboard") : tr("Your browser blocked copying."), ok ? "success" : "error");
                    }}>
                      <Copy className="size-4" aria-hidden="true" />
                    </IconButton>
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
