// Page range parsing for Split PDF. Pages are 1-based for people, 0-based in the result.

export type RangeResult = { ok: true; groups: number[][] } | { ok: false; message: string };

/**
 * "1-3, 5, 8-" -> [[0,1,2],[4],[7,8,9...]]. Each comma-separated part becomes one file.
 * An open end ("8-") runs to the last page.
 */
export function parseRanges(input: string, pageCount: number): RangeResult {
  const parts = input.split(/[,;\s]+/).map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return { ok: false, message: "Type the pages you want, for example 1-3, 5." };
  const groups: number[][] = [];
  for (const part of parts) {
    const m = /^(\d+)?\s*(?:(-|–)\s*(\d+)?)?$/.exec(part);
    if (!m || (!m[1] && !m[3])) return { ok: false, message: `"${part}" isn't a page or a range. Use numbers like 2 or 4-7.` };
    const from = m[1] ? Number(m[1]) : 1;
    const to = m[2] ? (m[3] ? Number(m[3]) : pageCount) : from;
    if (from < 1 || to < 1) return { ok: false, message: "Pages start at 1." };
    if (from > pageCount || to > pageCount) return { ok: false, message: `This PDF has ${pageCount} page${pageCount === 1 ? "" : "s"}. "${part}" goes past the end.` };
    if (to < from) return { ok: false, message: `"${part}" runs backwards. Write the smaller page first.` };
    groups.push(Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i));
  }
  return { ok: true, groups };
}

/** Pages cut into chunks of `size`: every 2 pages, every 10 pages... */
export function chunks(pageCount: number, size: number): number[][] {
  const n = Math.max(1, Math.floor(size));
  const out: number[][] = [];
  for (let i = 0; i < pageCount; i += n) out.push(Array.from({ length: Math.min(n, pageCount - i) }, (_, k) => i + k));
  return out;
}
