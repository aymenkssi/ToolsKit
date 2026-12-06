// Pure logic for the small text and developer tools. No DOM, no network:
// everything here runs in the browser tab, and in unit tests under Node.
// Messages are English keys (see fr.ts); the tools translate them for display.

import { msg } from "./i18n";

export type Result = { ok: true; output: string } | { ok: false; message: string; vars?: Record<string, string | number> };
const ok = (output: string): Result => ({ ok: true, output });
const fail = (message: string, vars?: Record<string, string | number>): Result => ({ ok: false, message, vars });

// ---------- Base64 ----------

export function base64Encode(text: string, urlSafe = false): Result {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  let out = btoa(bin);
  if (urlSafe) out = out.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return ok(out);
}

/** Decodes standard or URL-safe Base64, with or without padding or line breaks, and a data: prefix. */
export function base64Decode(input: string): Result {
  let s = input.trim().replace(/^data:[^,]*;base64,/i, "").replace(/\s+/g, "");
  if (!s) return ok("");
  if (!/^[A-Za-z0-9+/_-]*={0,2}$/.test(s)) return fail(msg("This isn't Base64: it has characters other than letters, digits, + / - _ and = at the end."));
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  s = s.replace(/=+$/, "");
  if (s.length % 4 === 1) return fail(msg("This Base64 is cut short: its length doesn't fit."));
  s += "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob(s);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  try {
    return ok(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return fail(msg("This decodes to binary data, not text (for example an image or a file)."));
  }
}

// ---------- URL encoding ----------

export type UrlMode = "component" | "uri";

export function urlEncode(text: string, mode: UrlMode, spaceAsPlus = false): Result {
  let out = mode === "uri" ? encodeURI(text) : encodeURIComponent(text);
  if (spaceAsPlus) out = out.replace(/%20/g, "+");
  return ok(out);
}

export function urlDecode(text: string, plusAsSpace = false): Result {
  try {
    return ok(decodeURIComponent(plusAsSpace ? text.replace(/\+/g, " ") : text));
  } catch {
    return fail(msg("A % sign isn't followed by a valid code, such as %20."));
  }
}

/** The parts and query parameters of a full address, or null if it isn't one. */
export function urlParts(text: string) {
  const s = text.trim();
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) return null;
  try {
    const u = new URL(s);
    return {
      protocol: u.protocol.replace(/:$/, ""),
      host: u.host,
      path: decodeSafe(u.pathname),
      hash: decodeSafe(u.hash.replace(/^#/, "")),
      params: [...u.searchParams.entries()],
    };
  } catch {
    return null;
  }
}

function decodeSafe(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

// ---------- HTML entities ----------

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escapes the five characters that matter in HTML; with `nonAscii`, also every character outside ASCII. */
export function htmlEncode(text: string, nonAscii = false): Result {
  let out = text.replace(/[&<>"']/g, (c) => ESCAPES[c]);
  if (nonAscii) out = out.replace(/[^\x00-\x7f]/gu, (c) => `&#${c.codePointAt(0)};`);
  return ok(out);
}

const BASIC_NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/**
 * Decodes entities, leaving tags as they are. Numeric entities are decoded here;
 * named ones go to `named` (the browser's own table in the tool, a short list in tests).
 */
export function htmlDecode(text: string, named: (entity: string) => string | null = (e) => BASIC_NAMED[e.slice(1, -1)] ?? null): Result {
  const out = text.replace(/&(#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);/gi, (whole, body: string) => {
    if (body[0] === "#") {
      const cp = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff) ? String.fromCodePoint(cp) : "�";
    }
    return named(whole) ?? whole;
  });
  return ok(out);
}

// ---------- Case ----------

export const CASES = ["upper", "lower", "title", "sentence", "camel", "pascal", "snake", "kebab", "constant", "dot"] as const;
export type CaseKind = (typeof CASES)[number];

/** Splits "helloWorld", "Hello-world", "HELLO_WORLD" and "hello world" into the same words. */
export function words(text: string) {
  return text
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

const cap = (w: string) => w.charAt(0).toLocaleUpperCase() + w.slice(1).toLocaleLowerCase();

/** Converts each line on its own, so a list of names stays a list. */
export function changeCase(text: string, kind: CaseKind): Result {
  const line = (l: string): string => {
    switch (kind) {
      case "upper":
        return l.toLocaleUpperCase();
      case "lower":
        return l.toLocaleLowerCase();
      case "title":
        return l.toLocaleLowerCase().replace(/(^|[\s\-–—(“"'])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase());
      case "sentence":
        return l.toLocaleLowerCase().replace(/(^\s*|[.!?…]\s+)(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase());
      case "camel": {
        const w = words(l);
        return w.map((x, i) => (i ? cap(x) : x.toLocaleLowerCase())).join("");
      }
      case "pascal":
        return words(l).map(cap).join("");
      case "snake":
        return words(l).map((x) => x.toLocaleLowerCase()).join("_");
      case "kebab":
        return words(l).map((x) => x.toLocaleLowerCase()).join("-");
      case "constant":
        return words(l).map((x) => x.toLocaleUpperCase()).join("_");
      case "dot":
        return words(l).map((x) => x.toLocaleLowerCase()).join(".");
    }
  };
  return ok(text.split("\n").map(line).join("\n"));
}

// ---------- Slug ----------

export type SlugOptions = { separator: "-" | "_"; lowercase: boolean; maxLength: number };

/** "Crème brûlée : la recette !" -> "creme-brulee-la-recette". Each line gives one slug. */
export function slugify(text: string, { separator, lowercase, maxLength }: SlugOptions): Result {
  const one = (l: string) => {
    let s = l
      .replace(/[ßæœÆŒøØłŁđĐ]/g, (c) => ({ ß: "ss", æ: "ae", œ: "oe", Æ: "AE", Œ: "OE", ø: "o", Ø: "O", ł: "l", Ł: "L", đ: "d", Đ: "D" })[c] ?? c)
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .replace(/&/g, " and ")
      .replace(/[^A-Za-z0-9]+/g, separator)
      .replace(new RegExp(`^\\${separator}+|\\${separator}+$`, "g"), "");
    if (lowercase) s = s.toLowerCase();
    if (maxLength > 0 && s.length > maxLength) {
      s = s.slice(0, maxLength);
      const cut = s.lastIndexOf(separator);
      if (cut > maxLength / 2) s = s.slice(0, cut);
    }
    return s;
  };
  return ok(text.split("\n").map((l) => (l.trim() ? one(l) : "")).join("\n"));
}

// ---------- Lines ----------

export type LineOptions = {
  trim: boolean;
  removeEmpty: boolean;
  dedupe: boolean;
  ignoreCase: boolean;
  sort: "none" | "az" | "za" | "natural" | "length" | "reverse" | "shuffle";
};

export function processLines(text: string, o: LineOptions, rand: () => number = Math.random): { output: string; before: number; after: number; removed: number } {
  let lines = text.split(/\r?\n/);
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  const before = lines.length;
  if (o.trim) lines = lines.map((l) => l.trim());
  if (o.removeEmpty) lines = lines.filter((l) => l.trim() !== "");
  if (o.dedupe) {
    const seen = new Set<string>();
    lines = lines.filter((l) => {
      const k = o.ignoreCase ? l.toLocaleLowerCase() : l;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  const collator = new Intl.Collator(undefined, { sensitivity: o.ignoreCase ? "base" : "variant", numeric: o.sort === "natural" });
  switch (o.sort) {
    case "az":
    case "natural":
      lines.sort(collator.compare);
      break;
    case "za":
      lines.sort((a, b) => collator.compare(b, a));
      break;
    case "length":
      lines.sort((a, b) => [...a].length - [...b].length || collator.compare(a, b));
      break;
    case "reverse":
      lines.reverse();
      break;
    case "shuffle":
      for (let i = lines.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [lines[i], lines[j]] = [lines[j], lines[i]];
      }
      break;
  }
  return { output: lines.join("\n"), before, after: lines.length, removed: before - lines.length };
}

// ---------- Diff ----------

export type DiffLine = { kind: "same" | "add" | "del"; text: string; a?: number; b?: number };

/**
 * Line diff with Myers' algorithm (the one git uses by default).
 * Returns null when the texts differ too much to compare quickly.
 */
export function diffLines(a: string, b: string, maxEdits = 4000): DiffLine[] | null {
  const A = a === "" ? [] : a.split(/\r?\n/);
  const B = b === "" ? [] : b.split(/\r?\n/);
  const N = A.length;
  const M = B.length;
  const max = Math.min(N + M, maxEdits);
  const off = max + 1;
  let v = new Int32Array(2 * max + 3);
  const trace: Int32Array[] = [];
  let found = N === 0 && M === 0;
  for (let d = 0; d <= max && !found; d++) {
    trace.push(v.slice());
    const next = v.slice();
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < N && y < M && A[x] === B[y]) {
        x++;
        y++;
      }
      next[off + k] = x;
      if (x >= N && y >= M) {
        found = true;
        break;
      }
    }
    v = next;
  }
  if (!found) return null;
  trace.push(v.slice());
  // Walk back through the saved frontiers.
  const out: DiffLine[] = [];
  let x = N;
  let y = M;
  for (let d = trace.length - 2; d >= 0; d--) {
    const vd = trace[d];
    const k = x - y;
    const prevK = k === -d || (k !== d && vd[off + k - 1] < vd[off + k + 1]) ? k + 1 : k - 1;
    const prevX = d === 0 ? 0 : vd[off + prevK];
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) {
      out.push({ kind: "same", text: A[x - 1], a: x, b: y });
      x--;
      y--;
    }
    if (d > 0) {
      if (x === prevX) out.push({ kind: "add", text: B[y - 1], b: y });
      else out.push({ kind: "del", text: A[x - 1], a: x });
    }
    x = prevX;
    y = prevY;
  }
  while (x > 0 && y > 0) {
    out.push({ kind: "same", text: A[x - 1], a: x, b: y });
    x--;
    y--;
  }
  return out.reverse();
}

// ---------- Number bases ----------

const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";

/** Reads a whole number in base 2 to 36 (with an optional 0x / 0b / 0o prefix and _ or space separators). */
export function parseInBase(input: string, base: number): { ok: true; value: bigint } | { ok: false; message: string; vars?: Record<string, string | number> } {
  let s = input.trim().toLowerCase().replace(/[_\s]/g, "");
  let neg = false;
  if (s.startsWith("-")) {
    neg = true;
    s = s.slice(1);
  }
  const prefix = { 16: "0x", 2: "0b", 8: "0o" }[base];
  if (prefix && s.startsWith(prefix)) s = s.slice(2);
  if (!s) return { ok: false, message: msg("Type a number.") };
  let value = BigInt(0);
  const B = BigInt(base);
  for (const ch of s) {
    const d = DIGITS.indexOf(ch);
    if (d < 0 || d >= base) return { ok: false, message: msg("“{char}” isn't a digit in base {base}."), vars: { char: ch, base } };
    value = value * B + BigInt(d);
  }
  return { ok: true, value: neg ? -value : value };
}

export function toBase(value: bigint, base: number) {
  return value.toString(base);
}

// ---------- Timestamps ----------

export type TimeInput = { ok: true; date: Date; read: "seconds" | "milliseconds" | "microseconds" | "date" } | { ok: false; message: string };

/** Reads a Unix time (seconds, milliseconds or microseconds, guessed from its size) or a date. */
export function parseTime(input: string): TimeInput {
  const s = input.trim();
  if (!s) return { ok: false, message: msg("Type a Unix time or a date.") };
  if (/^-?\d+(\.\d+)?$/.test(s)) {
    const n = Number(s);
    const abs = Math.abs(n);
    const read = abs >= 1e14 ? "microseconds" : abs >= 1e11 ? "milliseconds" : "seconds";
    const ms = read === "microseconds" ? n / 1000 : read === "milliseconds" ? n : n * 1000;
    const date = new Date(ms);
    if (Number.isNaN(date.getTime())) return { ok: false, message: msg("This number is too large to be a date.") };
    return { ok: true, date, read };
  }
  const date = new Date(s);
  if (Number.isNaN(date.getTime())) return { ok: false, message: msg("This isn't a date the browser can read. Try 2026-12-07 14:30 or 2026-12-07T14:30:00Z.") };
  return { ok: true, date, read: "date" };
}

// ---------- Colours ----------

export type Rgb = { r: number; g: number; b: number; a: number };

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** Reads #rgb, #rrggbb(aa), rgb(), hsl() and a few names. */
export function parseColor(input: string): Rgb | null {
  const s = input.trim().toLowerCase();
  const named: Record<string, string> = { black: "#000000", white: "#ffffff", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", purple: "#800080", gray: "#808080", grey: "#808080", transparent: "#00000000" };
  const hex = (named[s] ?? s).replace(/^#/, "");
  if (/^[0-9a-f]{3,4}$/.test(hex) || /^[0-9a-f]{6}$/.test(hex) || /^[0-9a-f]{8}$/.test(hex)) {
    const full = hex.length <= 4 ? [...hex].map((c) => c + c).join("") : hex;
    const n = (i: number) => parseInt(full.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: full.length === 8 ? Math.round((n(6) / 255) * 100) / 100 : 1 };
  }
  const fn = s.match(/^(rgba?|hsla?)\(\s*([^)]*)\)$/);
  if (!fn) return null;
  const parts = fn[2].split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return null;
  const num = (p: string, scale: number) => (p.endsWith("%") ? (parseFloat(p) / 100) * scale : parseFloat(p));
  const alpha = parts[3] !== undefined ? clamp(num(parts[3], 1)) : 1;
  if (fn[1].startsWith("rgb")) {
    const [r, g, b] = parts.slice(0, 3).map((p) => Math.round(clamp(num(p, 255), 0, 255)));
    if ([r, g, b].some(Number.isNaN)) return null;
    return { r, g, b, a: alpha };
  }
  const h = parseFloat(parts[0]);
  const sat = clamp(parseFloat(parts[1]) / 100);
  const l = clamp(parseFloat(parts[2]) / 100);
  if ([h, sat, l].some(Number.isNaN)) return null;
  return { ...hslToRgb(h, sat, l), a: alpha };
}

function hslToRgb(h: number, s: number, l: number) {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255) };
}

const round = (v: number, d = 0) => Math.round(v * 10 ** d) / 10 ** d;

export function toHex({ r, g, b, a }: Rgb) {
  const h = (v: number) => v.toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}${a < 1 ? h(Math.round(a * 255)) : ""}`;
}

export function toRgbString({ r, g, b, a }: Rgb) {
  return a < 1 ? `rgb(${r} ${g} ${b} / ${round(a, 2)})` : `rgb(${r} ${g} ${b})`;
}

export function toHsl({ r, g, b }: Rgb) {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  if (d) h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  h = (h * 60 + 360) % 360;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  return { h: round(h), s: round(s * 100), l: round(l * 100) };
}

export function toHslString(c: Rgb) {
  const { h, s, l } = toHsl(c);
  return c.a < 1 ? `hsl(${h} ${s}% ${l}% / ${round(c.a, 2)})` : `hsl(${h} ${s}% ${l}%)`;
}

const lin = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** OKLCH, the perceptual space modern CSS uses for palettes. */
export function toOklchString(c: Rgb) {
  const r = lin(c.r), g = lin(c.g), b = lin(c.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.sqrt(A * A + B * B);
  const H = C < 0.0001 ? 0 : (Math.atan2(B, A) * 180) / Math.PI;
  const alpha = c.a < 1 ? ` / ${round(c.a, 2)}` : "";
  return `oklch(${round(L * 100, 1)}% ${round(C, 3)} ${round((H + 360) % 360, 1)}${alpha})`;
}

/** WCAG 2 contrast ratio between two opaque colours. */
export function contrast(x: Rgb, y: Rgb) {
  const lum = (c: Rgb) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const [hi, lo] = [lum(x), lum(y)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}

// ---------- IDs ----------

const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const dashed = (h: string) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;

export function uuidV4(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  const b = random(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  return dashed(hex(b));
}

/** Version 7: starts with the time in milliseconds, so IDs sort by creation time. */
export function uuidV7(now = Date.now(), random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  const b = random(16);
  let t = now;
  for (let i = 5; i >= 0; i--) {
    b[i] = t % 256;
    t = Math.floor(t / 256);
  }
  b[6] = (b[6] & 0x0f) | 0x70;
  b[8] = (b[8] & 0x3f) | 0x80;
  return dashed(hex(b));
}

// ---------- MD5 ----------
// Kept for checking downloads against published MD5 sums. It is broken for
// security uses, which the tool says. Written from RFC 1321.

const S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);

export function md5(data: Uint8Array) {
  const len = data.length;
  const padded = new Uint8Array((((len + 8) >> 6) + 1) << 6);
  padded.set(data);
  padded[len] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, (len * 8) >>> 0, true);
  view.setUint32(padded.length - 4, Math.floor(len / 0x20000000), true);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const M = new Uint32Array(16);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) M[i] = view.getUint32(off + i * 4, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F: number, g: number;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + M[g]) >>> 0;
      A = D;
      D = C;
      C = B;
      B = (B + ((F << S[i]) | (F >>> (32 - S[i])))) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  const out = new Uint8Array(16);
  const ov = new DataView(out.buffer);
  [a0, b0, c0, d0].forEach((w, i) => ov.setUint32(i * 4, w, true));
  return hex(out);
}

export const toHexString = hex;

// ---------- Lorem ipsum ----------

// The classic filler, from Cicero's De finibus (45 BC), in the scrambled form typesetters use.
const LOREM = ("lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum " +
  "curabitur pretium tincidunt lacus nulla gravida orci a odio nullam varius turpis et commodo pharetra est eros bibendum elit nec luctus magna felis sollicitudin mauris integer in mauris eu nibh euismod gravida praesent morbi").split(" ");

export type LoremUnit = "paragraphs" | "sentences" | "words";

/** Seeded so tests are stable; the tool passes Math.random. */
export function lorem(count: number, unit: LoremUnit, startClassic: boolean, rand: () => number = Math.random) {
  const pick = () => LOREM[Math.floor(rand() * LOREM.length)];
  const range = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const sentence = () => {
    const n = range(6, 14);
    const w = Array.from({ length: n }, pick);
    if (n > 8) w[range(2, n - 4)] += ",";
    const s = w.join(" ");
    return s.charAt(0).toUpperCase() + s.slice(1) + ".";
  };
  const CLASSIC = "Lorem ipsum dolor sit amet, consectetur adipiscing elit.";
  if (unit === "words") {
    const w = Array.from({ length: count }, pick);
    if (startClassic) ["lorem", "ipsum", "dolor", "sit", "amet"].slice(0, count).forEach((x, i) => (w[i] = x));
    const s = w.join(" ");
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  if (unit === "sentences") {
    const s = Array.from({ length: count }, sentence);
    if (startClassic && count) s[0] = CLASSIC;
    return s.join(" ");
  }
  const paras = Array.from({ length: count }, () => Array.from({ length: range(3, 6) }, sentence));
  if (startClassic && count) paras[0][0] = CLASSIC;
  return paras.map((p) => p.join(" ")).join("\n\n");
}

/** A small seeded generator for tests (mulberry32). */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
