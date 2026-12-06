// Decides which tools can open a dropped file or a pasted text (flows F01, F02).
// File type comes from the first bytes, not the name: extensions lie.

import { TOOLS, byRank, type Tool } from "./registry";

const SIGNATURES: { type: string; bytes: (number | null)[]; offset?: number }[] = [
  { type: "application/pdf", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // %PDF-
  { type: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { type: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
  { type: "image/gif", bytes: [0x47, 0x49, 0x46, 0x38] },
  { type: "image/webp", bytes: [0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50] },
  { type: "image/bmp", bytes: [0x42, 0x4d, null, null, null, null, 0x00, 0x00, 0x00, 0x00] },
  { type: "image/avif", bytes: [0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69], offset: 4 }, // ftypavi(f|s), before MP4
  { type: "application/zip", bytes: [0x50, 0x4b, 0x03, 0x04] },
  { type: "video/mp4", bytes: [0x66, 0x74, 0x79, 0x70], offset: 4 },
];

export function sniffBytes(head: Uint8Array): string | null {
  for (const s of SIGNATURES) {
    const off = s.offset ?? 0;
    if (head.length < off + s.bytes.length) continue;
    if (s.bytes.every((b, i) => b === null || head[off + i] === b)) return s.type;
  }
  return null;
}

/** Best guess at a file's real type: magic bytes first, then the browser's MIME, then the extension. */
export async function sniffFile(file: File): Promise<string> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const byBytes = sniffBytes(head);
  if (byBytes) return byBytes;
  const name = file.name.toLowerCase();
  if (name.endsWith(".json")) return "application/json";
  if (name.endsWith(".csv")) return "text/csv";
  return file.type || "application/octet-stream";
}

function accepts(tool: Tool, type: string, name: string) {
  return tool.accepts.some((a) => (a.startsWith(".") ? name.toLowerCase().endsWith(a) : a === type));
}

export async function toolsForFiles(files: File[]): Promise<{ tools: Tool[]; type: string | null }> {
  if (!files.length) return { tools: [], type: null };
  const types = await Promise.all(files.map(sniffFile));
  const first = types[0];
  const sameType = types.every((t) => t === first);
  // Mixed types: only tools that accept every file.
  // Several files only go to tools that take several; one file can go to any tool that accepts it.
  const tools = TOOLS.filter((t) => (files.length > 1 ? t.input === "files" : t.input === "file" || t.input === "files" || t.input === "text") &&
    files.every((f, i) => accepts(t, types[i], f.name)))
    // Several files prefer tools that take several.
    .sort((a, b) => (files.length > 1 ? Number(b.input === "files") - Number(a.input === "files") : 0) || byRank(a, b));
  return { tools, type: sameType ? first : null };
}

export type TextKind = "json" | "jwt" | "url" | "csv";

export function sniffText(text: string): TextKind | null {
  const s = text.trim();
  if (!s) return null;
  if (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(s) && s.startsWith("eyJ")) return "jwt";
  if ((s.startsWith("{") || s.startsWith("[")) && looksLikeJson(s)) return "json";
  if (/^https?:\/\/\S+$/i.test(s)) return "url";
  const lines = s.split(/\r?\n/).slice(0, 5);
  if (lines.length > 1 && lines.every((l) => l.includes(",")) && new Set(lines.map((l) => l.split(",").length)).size === 1) return "csv";
  return null;
}

function looksLikeJson(s: string) {
  try {
    JSON.parse(s);
    return true;
  } catch {
    return false;
  }
}

export function toolsForText(text: string): { tools: Tool[]; kind: TextKind | null } {
  const kind = sniffText(text);
  if (!kind) return { tools: [], kind };
  return { tools: TOOLS.filter((t) => t.sniff?.includes(kind)).sort(byRank), kind };
}
