"use client";

import { Copy } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { IconButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/forms";
import { useIncoming } from "@/lib/incoming";
import { publishOutput } from "@/lib/outbox";
import { copyText } from "@/lib/output";
import { contrast, parseColor, toHex, toHslString, toOklchString, toRgbString, type Rgb } from "@/lib/convert";
import { intlLocale } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";

const WHITE: Rgb = { r: 255, g: 255, b: 255, a: 1 };
const BLACK: Rgb = { r: 0, g: 0, b: 0, a: 1 };

export default function ColorConverter() {
  const tr = useT();
  const toast = useToast();
  const [input, setInput] = useState("#7a2f6b");
  const deferred = useDeferredValue(input);
  const c = useMemo(() => parseColor(deferred), [deferred]);

  useIncoming("color-converter", ({ text }) => text && setInput(text.trim()));
  useEffect(() => {
    publishOutput("color-converter", c ? { text: toHex(c) } : null);
  }, [c]);

  const rows: [string, string][] = c ? [["HEX", toHex(c)], ["RGB", toRgbString(c)], ["HSL", toHslString(c)], ["OKLCH", toOklchString(c)]] : [];
  const opaque = c ? { ...c, a: 1 } : null;
  const ratios = opaque ? [[tr("On white"), contrast(opaque, WHITE)], [tr("On black"), contrast(opaque, BLACK)]] as const : [];
  const fmt = (n: number) => n.toLocaleString(intlLocale(tr.locale), { maximumFractionDigits: 2 });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <Field label={tr("Colour")} hint={tr("HEX, rgb() or hsl(), as in CSS")}>
            {({ id, describedBy }) => <Input id={id} className="font-mono" value={input} aria-describedby={describedBy} aria-invalid={!c && input.trim() !== "" ? true : undefined} onChange={(e) => setInput(e.target.value)} />}
          </Field>
        </div>
        <label className="mb-5 flex cursor-pointer items-center gap-2 text-sm font-semibold">
          <input type="color" className="size-10 cursor-pointer rounded-md border border-border-input bg-surface p-0.5" value={c ? toHex({ ...c, a: 1 }).slice(0, 7) : "#000000"} onChange={(e) => setInput(e.target.value)} />
          {tr("Pick")}
        </label>
      </div>

      <div aria-live="polite">{!c && <StatusBar tone={input.trim() ? "error" : "neutral"}>{tr("Type a colour such as #1e90ff, rgb(30 144 255) or hsl(210 100% 56%).")}</StatusBar>}</div>

      {c && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[200px_1fr]">
          {/* The swatch is the user's own colour, so it is set inline rather than from the tokens. */}
          <div className="flex min-h-32 flex-col justify-end rounded-lg border border-border p-3" style={{ background: toRgbString(c) }}>
            <span className="sr-only">{tr("Preview of {color}", { color: toHex(c) })}</span>
          </div>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">{tr("The colour in each format")}</caption>
              <tbody>
                {rows.map(([k, v]) => (
                  <tr key={k} className="odd:bg-surface even:bg-surface-2">
                    <th scope="row" className="w-24 px-4 py-2 font-semibold">{k}</th>
                    <td className="px-4 py-2 font-mono break-all text-secondary">{v}</td>
                    <td className="w-12 px-2 py-1 text-right">
                      <IconButton size="sm" aria-label={tr("Copy {name}", { name: k })} onClick={async () => {
                        const ok = await copyText(v);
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
        </div>
      )}

      {c && (
        <section aria-labelledby="contrast-h" className="flex flex-col gap-2">
          <h2 id="contrast-h" className="text-sm font-semibold">{tr("Contrast for text (WCAG)")}</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ratios.map(([label, ratio]) => (
              <div key={label} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2">
                <span className="text-sm">{label} · <span className="font-mono font-semibold">{fmt(ratio)}:1</span></span>
                <span className="flex gap-1">
                  <Badge tone={ratio >= 4.5 ? "success" : "danger"}>{ratio >= 4.5 ? tr("AA text ✓") : tr("AA text ✗")}</Badge>
                  <Badge tone={ratio >= 7 ? "success" : "neutral"}>{ratio >= 7 ? tr("AAA ✓") : tr("AAA ✗")}</Badge>
                </span>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted">{tr("AA needs 4.5:1 for body text and 3:1 for large text and icons. AAA needs 7:1.")}</p>
        </section>
      )}
    </div>
  );
}
