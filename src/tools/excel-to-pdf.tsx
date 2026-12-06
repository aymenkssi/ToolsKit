"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusBar } from "@/components/ui/feedback";
import { DropZone, formatBytes } from "@/components/ui/files";
import { Checkbox, RadioCards } from "@/components/ui/forms";
import { PrintFrame } from "@/components/pages/print-frame";
import { useIncoming } from "@/lib/incoming";
import { baseName } from "@/lib/output";
import { intlLocale } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";

const MAX = 50 * 1024 * 1024;
type Cell = string | number | boolean | Date | null;
type Sheet = { sheet: string; data: Cell[][] };

/** Drops empty rows and the empty columns on the right, so a sheet prints only what it holds. */
export function tidy(rows: Cell[][]): Cell[][] {
  const filled = (c: Cell) => c !== null && c !== "";
  const kept = rows.filter((r) => r.some(filled));
  const width = Math.max(0, ...kept.map((r) => r.reduce<number>((w, c, i) => (filled(c) ? i + 1 : w), 0)));
  return kept.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? null));
}

function sheetsToHtml(doc: Document, sheets: Sheet[], opts: { landscape: boolean; header: boolean; locale: string; emptyLabel: string }) {
  const num = new Intl.NumberFormat(opts.locale, { maximumFractionDigits: 10 });
  const date = new Intl.DateTimeFormat(opts.locale, { dateStyle: "medium" });
  const show = (c: Cell) => (c === null ? "" : c instanceof Date ? date.format(c) : typeof c === "number" ? num.format(c) : typeof c === "boolean" ? (c ? "✓" : "✗") : c);
  const style = doc.createElement("style");
  // The PDF's own look: plain document colours, not the site's interface colours.
  style.textContent = `
    @page { size: A4 ${opts.landscape ? "landscape" : "portrait"}; margin: 12mm; }
    body { font: 9pt/1.35 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #111; margin: 16px; background: #fff; }
    h2 { font-size: 12pt; margin: 0 0 8px; }
    section + section { break-before: page; margin-top: 32px; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 0.5pt solid #bbb; padding: 3px 5px; vertical-align: top; text-align: left; }
    td.n { text-align: right; font-variant-numeric: tabular-nums; }
    thead th { background: #eee; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    p.empty { color: #666; }`;
  doc.head.append(style);
  for (const s of sheets) {
    const sec = doc.createElement("section");
    const h = doc.createElement("h2");
    h.textContent = s.sheet;
    sec.append(h);
    const rows = tidy(s.data);
    if (!rows.length) {
      const p = doc.createElement("p");
      p.className = "empty";
      p.textContent = opts.emptyLabel;
      sec.append(p);
    } else {
      const table = doc.createElement("table");
      const head = opts.header ? rows[0] : null;
      const body = opts.header ? rows.slice(1) : rows;
      if (head) {
        const tr = table.createTHead().insertRow();
        head.forEach((c) => { const th = doc.createElement("th"); th.textContent = show(c); tr.append(th); });
      }
      const tb = table.createTBody();
      for (const r of body) {
        const tr = tb.insertRow();
        r.forEach((c) => { const td = tr.insertCell(); td.textContent = show(c); if (typeof c === "number") td.className = "n"; });
      }
      sec.append(table);
    }
    doc.body.append(sec);
  }
}

export default function ExcelToPdf() {
  const tr = useT();
  const [file, setFile] = useState<File | null>(null);
  const [sheets, setSheets] = useState<Sheet[] | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [landscape, setLandscape] = useState(true);
  const [header, setHeader] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function take(f: File) {
    setError(null);
    setSheets(null);
    if (f.size > MAX) {
      setError(tr("This file is {size}. The limit is {max}.", { size: formatBytes(f.size, tr.locale), max: formatBytes(MAX, tr.locale) }));
      return;
    }
    if (!/\.xlsx$/i.test(f.name)) {
      setError(tr("Only .xlsx files can be opened. Save an older .xls as .xlsx in Excel first."));
      return;
    }
    try {
      const { default: readXlsxFile } = await import("read-excel-file/browser");
      const all = (await readXlsxFile(f)) as Sheet[];
      setFile(f);
      setSheets(all);
      setChosen(all.map((s) => s.sheet));
    } catch {
      setError(tr("This file couldn't be read. It may be damaged, or not really in this format."));
    }
  }

  useIncoming("excel-to-pdf", ({ files }) => { if (files[0]) void take(files[0]); });

  if (!file || !sheets) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone title={tr("Drop an Excel file")} accept={[".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]} acceptLabel={tr("One .xlsx · up to 50 MB")} onFiles={(f) => void take(f[0])} />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const picked = sheets.filter((s) => chosen.includes(s.sheet));
  const key = `${file.name}-${file.lastModified}-${chosen.join("|")}-${landscape}-${header}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-md border border-border bg-surface px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold" title={file.name}>{file.name}</p>
          <p className="text-xs text-muted">{formatBytes(file.size, tr.locale)} · {tr(sheets.length === 1 ? "{n} sheet" : "{n} sheets", { n: sheets.length })}</p>
        </div>
        <Button size="sm" variant="ghost" icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setFile(null); setSheets(null); }}>{tr("Choose another file")}</Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {sheets.length > 1 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-semibold text-text">{tr("Sheets")}</legend>
            {sheets.map((s) => (
              <Checkbox key={s.sheet} label={s.sheet} checked={chosen.includes(s.sheet)} onChange={(e) => setChosen(e.target.checked ? sheets.map((x) => x.sheet).filter((n) => n === s.sheet || chosen.includes(n)) : chosen.filter((n) => n !== s.sheet))} />
            ))}
          </fieldset>
        )}
        <div className="flex flex-col gap-3">
          <RadioCards
            legend={tr("Page direction")}
            name="direction"
            value={landscape ? "landscape" : "portrait"}
            onChange={(v) => setLandscape(v === "landscape")}
            options={[{ value: "landscape", label: tr("Landscape") }, { value: "portrait", label: tr("Portrait") }]}
          />
          <Checkbox label={tr("The first row holds the column titles")} hint={tr("It is repeated at the top of every page.")} checked={header} onChange={(e) => setHeader(e.target.checked)} />
        </div>
      </div>
      {picked.length ? (
        <PrintFrame
          build={async (doc) => sheetsToHtml(doc, picked, { landscape, header, locale: intlLocale(tr.locale), emptyLabel: tr("This sheet is empty.") })}
          buildKey={key}
          title={baseName(file.name)}
          label={tr("Preview of the sheets")}
        />
      ) : (
        <StatusBar tone="error">{tr("Choose at least one sheet.")}</StatusBar>
      )}
    </div>
  );
}
