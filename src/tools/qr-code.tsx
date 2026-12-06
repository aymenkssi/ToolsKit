"use client";

import { trackToolUse } from "@/lib/track";

import QRCode from "qrcode";
import { Download } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { Field, RadioCards, Select, Textarea } from "@/components/ui/forms";
import { useIncoming } from "@/lib/incoming";
import { downloadBlob } from "@/lib/output";
import { useT } from "@/lib/i18n/client";

type Level = "L" | "M" | "Q" | "H";

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

// Starting colours for the code itself (user data, not page styling).
const DARK = "#111111";
const LIGHT = "#ffffff";

export default function QrCode() {
  const tr = useT();
  const toast = useToast();
  const [text, setText] = useState("https://example.com/menu");
  const [level, setLevel] = useState<Level>("M");
  const [size, setSize] = useState("512");
  const [dark, setDark] = useState(DARK);
  const [light, setLight] = useState(LIGHT);
  const [svg, setSvg] = useState<{ key: string; svg: string } | { key: string; error: string } | null>(null);
  const deferred = useDeferredValue(text);
  const opts = { errorCorrectionLevel: level, margin: 2, color: { dark, light } };
  const key = JSON.stringify([deferred, level, dark, light]);

  useIncoming("qr-code", ({ text: t }) => {
    if (t) setText(t.trim());
  });

  useEffect(() => {
    if (!deferred) return;
    let live = true;
    QRCode.toString(deferred, { ...opts, type: "svg" }).then(
      (s) => live && setSvg({ key, svg: s }),
      () => live && setSvg({ key, error: tr("That's too much text for one QR code. Shorten it, or lower the error correction.") }),
    );
    return () => {
      live = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- key covers the options

  const current = svg?.key === key ? svg : null;
  const lowContrast = contrast(dark, light) < 4;
  const inverted = luminance(dark) > luminance(light);

  async function png() {
    const url = await QRCode.toDataURL(deferred, { ...opts, width: Number(size) });
    // Decode the data URL by hand: fetch() on it would be blocked by the page's security policy.
    const bin = atob(url.slice(url.indexOf(",") + 1));
    const blob = new Blob([Uint8Array.from(bin, (c) => c.charCodeAt(0))], { type: "image/png" });
    downloadBlob(blob, "qr-code.png");
    trackToolUse("qr-code");
    toast(tr("PNG downloaded"));
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
      <div className="flex min-w-0 flex-col gap-4">
        <Field label={tr("Text or link")} hint={tr("{n} bytes. Shorter text makes a simpler code that scans more easily.", { n: new TextEncoder().encode(text).length })}>
          {({ id, describedBy }) => <Textarea id={id} rows={4} value={text} aria-describedby={describedBy} onChange={(e) => setText(e.target.value)} placeholder={tr("https://…")} />}
        </Field>
        <RadioCards<Level>
          legend={tr("Error correction")}
          name="level"
          value={level}
          columns={4}
          onChange={setLevel}
          options={[
            { value: "L", label: tr("Low"), hint: "7% · smallest" },
            { value: "M", label: tr("Medium"), hint: "15% · usual" },
            { value: "Q", label: tr("High"), hint: "25%" },
            { value: "H", label: tr("Highest"), hint: "30% · survives a logo or wear" },
          ]}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label={tr("Code colour")}>
            {({ id }) => <input id={id} type="color" value={dark} onChange={(e) => setDark(e.target.value)} className="h-10 w-full cursor-pointer rounded-md border border-border-input bg-surface" />}
          </Field>
          <Field label={tr("Background")}>
            {({ id }) => <input id={id} type="color" value={light} onChange={(e) => setLight(e.target.value)} className="h-10 w-full cursor-pointer rounded-md border border-border-input bg-surface" />}
          </Field>
          <Field label={tr("PNG size")}>
            {({ id }) => (
              <Select id={id} value={size} onChange={(e) => setSize(e.target.value)}>
                <option value="256">{tr("256 px")}</option>
                <option value="512">{tr("512 px")}</option>
                <option value="1024">{tr("1024 px")}</option>
                <option value="2048">{tr("2048 px (print)")}</option>
              </Select>
            )}
          </Field>
        </div>
        {(lowContrast || inverted) && (
          <StatusBar tone="error">
            {inverted ? tr("Light code on a dark background doesn't scan on many phones. ") : ""}
            {lowContrast ? tr("The colours are too close: some cameras won't read it.") : ""}
          </StatusBar>
        )}
      </div>

      <div className="flex flex-col items-center gap-3">
        <div className="flex aspect-square w-full max-w-80 items-center justify-center rounded-lg border border-border bg-surface-2 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- generated locally */}
          {text && current && "svg" in current && <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(current.svg)}`} alt={tr("QR code for: {text}", { text: deferred })} className="size-full" />}
          {!text && <p className="px-6 text-center text-sm text-muted">{tr("Type something to make a code.")}</p>}
        </div>
        {text && current && "error" in current && <StatusBar tone="error">{current.error}</StatusBar>}
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="primary" disabled={!text || !current || "error" in current} icon={<Download className="size-4" aria-hidden="true" />} onClick={png}>
            {tr("PNG")}</Button>
          <Button
            variant="secondary"
            disabled={!text || !current || "error" in current}
            icon={<Download className="size-4" aria-hidden="true" />}
            onClick={() => { if (current && "svg" in current) { downloadBlob(new Blob([current.svg], { type: "image/svg+xml" }), "qr-code.svg"); trackToolUse("qr-code"); } }}
          >
            {tr("SVG")}</Button>
        </div>
        <p className="text-center text-xs text-muted">{tr("Scan it with your phone before you print it. The code never expires: it holds the text itself.")}</p>
      </div>
    </div>
  );
}
