"use client";

import { Clock, Copy } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { Field, Input, Select } from "@/components/ui/forms";
import { useIncoming } from "@/lib/incoming";
import { publishOutput } from "@/lib/outbox";
import { copyText } from "@/lib/output";
import { parseTime } from "@/lib/convert";
import { intlLocale, msg } from "@/lib/i18n";
import { useLocale, useT } from "@/lib/i18n/client";

const READ: Record<string, string> = {
  seconds: msg("Read as seconds since 1 January 1970 (UTC)."),
  milliseconds: msg("Read as milliseconds since 1 January 1970 (UTC)."),
  microseconds: msg("Read as microseconds since 1 January 1970 (UTC)."),
  date: msg("Read as a date."),
};

const ZONES = ["UTC", "Europe/Paris", "Europe/London", "America/New_York", "America/Los_Angeles", "America/Montreal", "Africa/Casablanca", "Africa/Algiers", "Africa/Tunis", "Asia/Dubai", "Asia/Tokyo", "Australia/Sydney"];

function relative(date: Date, now: number, locale: string) {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const sec = Math.round((date.getTime() - now) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]];
  for (const [u, s] of units) if (Math.abs(sec) >= s || u === "second") return rtf.format(Math.round(sec / s), u);
  return "";
}

export default function TimestampConverter() {
  const tr = useT();
  const locale = useLocale();
  const toast = useToast();
  const [input, setInput] = useState("1765000000");
  const [zone, setZone] = useState("Europe/Paris");
  const [now, setNow] = useState(() => Date.now());
  const deferred = useDeferredValue(input);
  const r = useMemo(() => parseTime(deferred), [deferred]);
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useIncoming("timestamp-converter", ({ text }) => text && setInput(text.trim()));
  useEffect(() => {
    publishOutput("timestamp-converter", r.ok ? { text: r.date.toISOString() } : null);
  }, [r]);

  const rows: [string, string][] = r.ok
    ? (() => {
        const d = r.date;
        const fmt = (timeZone: string) => d.toLocaleString(intlLocale(locale), { timeZone, dateStyle: "full", timeStyle: "long" });
        return [
          [tr("Unix time (seconds)"), String(Math.floor(d.getTime() / 1000))],
          [tr("Unix time (milliseconds)"), String(d.getTime())],
          [tr("ISO 8601 (UTC)"), d.toISOString()],
          [tr("Your time zone ({zone})", { zone: here }), fmt(here)],
          [zone, fmt(zone)],
          [tr("HTTP and email format"), d.toUTCString()],
          [tr("From now"), relative(d, now, intlLocale(locale))],
        ];
      })()
    : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <Field label={tr("Unix time or date")} hint={tr("Seconds, milliseconds or a date such as 2026-12-07 14:30")}>
            {({ id, describedBy }) => <Input id={id} className="font-mono" value={input} aria-describedby={describedBy} aria-invalid={!r.ok && input.trim() !== "" ? true : undefined} onChange={(e) => setInput(e.target.value)} />}
          </Field>
        </div>
        <Button
          variant="secondary"
          className="mb-5"
          icon={<Clock className="size-4" aria-hidden="true" />}
          onClick={() => {
            const t = Date.now();
            setNow(t);
            setInput(String(Math.floor(t / 1000)));
          }}
        >
          {tr("Now")}</Button>
        <div className="mb-5 w-full sm:w-56">
          <Field label={tr("Also show in")}>
            {({ id }) => (
              <Select id={id} value={zone} onChange={(e) => setZone(e.target.value)}>
                {ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
              </Select>
            )}
          </Field>
        </div>
      </div>

      <div aria-live="polite">
        {r.ok ? <StatusBar tone="success">{tr(READ[r.read])}</StatusBar> : <StatusBar tone={input.trim() ? "error" : "neutral"}>{tr(r.message)}</StatusBar>}
      </div>

      {r.ok && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{tr("The same moment in several formats")}</caption>
            <tbody>
              {rows.map(([k, v]) => (
                <tr key={k} className="odd:bg-surface even:bg-surface-2">
                  <th scope="row" className="w-1/3 px-4 py-2 font-semibold">{k}</th>
                  <td className="px-4 py-2 font-mono break-all text-secondary">{v}</td>
                  <td className="w-12 px-2 py-1 text-right">
                    <IconButton
                      size="sm"
                      aria-label={tr("Copy {name}", { name: k })}
                      onClick={async () => {
                        const ok = await copyText(v);
                        toast(ok ? tr("Copied to clipboard") : tr("Your browser blocked copying."), ok ? "success" : "error");
                      }}
                    >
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
