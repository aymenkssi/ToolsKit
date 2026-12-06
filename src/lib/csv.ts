// CSV <-> JSON. Follows RFC 4180: quoted fields may hold commas, quotes ("") and line breaks.

export type Delimiter = "," | ";" | "\t" | "|";

/** Picks the delimiter that splits the first lines into the most equal, non-trivial columns. */
export function detectDelimiter(text: string): Delimiter {
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 10);
  let best: Delimiter = ",";
  let bestScore = 0;
  for (const d of [",", ";", "\t", "|"] as Delimiter[]) {
    const counts = lines.map((l) => splitLine(l, d).length);
    if (!counts.length || counts[0] < 2) continue;
    const same = counts.filter((c) => c === counts[0]).length;
    const score = same * counts[0];
    if (score > bestScore) {
      best = d;
      bestScore = score;
    }
  }
  return best;
}

function splitLine(line: string, d: string) {
  return parseCsv(line, d as Delimiter).rows[0] ?? [];
}

export function parseCsv(text: string, delimiter: Delimiter): { rows: string[][]; error?: string } {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let i = 0;
  const s = text.replace(/^﻿/, "");
  while (i < s.length) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i += 2; continue; }
        quoted = false; i++; continue;
      }
      field += c; i++; continue;
    }
    if (c === '"' && field === "") { quoted = true; i++; continue; }
    if (c === delimiter) { row.push(field); field = ""; i++; continue; }
    if (c === "\n" || c === "\r") {
      row.push(field); rows.push(row); row = []; field = "";
      i += c === "\r" && s[i + 1] === "\n" ? 2 : 1;
      continue;
    }
    field += c; i++;
  }
  if (quoted) return { rows, error: "A quoted field is never closed. Check for a missing \" character." };
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return { rows: rows.filter((r) => !(r.length === 1 && r[0] === "")) };
}

function typed(v: string): unknown {
  if (v === "") return "";
  if (v === "true") return true;
  if (v === "false") return false;
  if (v === "null") return null;
  // Numbers only when they round-trip exactly: keeps "007" and long IDs as text.
  if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(v) && String(Number(v)) === v) return Number(v);
  return v;
}

export function csvToJson(text: string, opts: { delimiter?: Delimiter; header: boolean; types: boolean }) {
  const delimiter = opts.delimiter ?? detectDelimiter(text);
  const { rows, error } = parseCsv(text, delimiter);
  if (error) return { ok: false as const, message: error };
  if (!rows.length) return { ok: false as const, message: "Paste CSV to start." };
  const val = (v: string) => (opts.types ? typed(v) : v);
  if (!opts.header) return { ok: true as const, value: rows.map((r) => r.map(val)), rows: rows.length, delimiter };
  const [head, ...body] = rows;
  const keys = head.map((k, i) => k.trim() || `column${i + 1}`);
  const seen = new Map<string, number>();
  const unique = keys.map((k) => {
    const n = seen.get(k) ?? 0;
    seen.set(k, n + 1);
    return n ? `${k}_${n + 1}` : k;
  });
  const value = body.map((r) => Object.fromEntries(unique.map((k, i) => [k, val(r[i] ?? "")])));
  return { ok: true as const, value, rows: body.length, delimiter };
}

function cell(v: unknown, d: string) {
  const s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  return /["\r\n]/.test(s) || s.includes(d) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function jsonToCsv(text: string, delimiter: Delimiter = ",") {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false as const, message: "That isn't valid JSON. Check it in the JSON Formatter first." };
  }
  if (!Array.isArray(data)) data = [data];
  const list = data as unknown[];
  if (!list.length) return { ok: false as const, message: "The array is empty, so there are no rows to write." };
  if (list.every(Array.isArray)) {
    return { ok: true as const, output: (list as unknown[][]).map((r) => r.map((v) => cell(v, delimiter)).join(delimiter)).join("\r\n"), rows: list.length };
  }
  if (!list.every((x) => x && typeof x === "object" && !Array.isArray(x))) {
    return { ok: false as const, message: "Use an array of objects, like [{\"name\": \"Ada\"}], or an array of arrays." };
  }
  const keys: string[] = [];
  for (const o of list as Record<string, unknown>[]) for (const k of Object.keys(o)) if (!keys.includes(k)) keys.push(k);
  const lines = [keys.map((k) => cell(k, delimiter)).join(delimiter)];
  for (const o of list as Record<string, unknown>[]) lines.push(keys.map((k) => cell(o[k], delimiter)).join(delimiter));
  return { ok: true as const, output: lines.join("\r\n"), rows: list.length };
}
