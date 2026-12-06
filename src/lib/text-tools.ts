// Pure helpers for the text tools. Exported for unit tests.

// ---------- JWT ----------

export type DecodedJwt = { header: Record<string, unknown>; payload: Record<string, unknown>; signature: string };

function b64url(part: string) {
  const s = part.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(s + "=".repeat((4 - (s.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function decodeJwt(token: string): { ok: true; jwt: DecodedJwt } | { ok: false; message: string } {
  const t = token.trim().replace(/^Bearer\s+/i, "");
  if (!t) return { ok: false, message: "Paste a token to decode it." };
  const parts = t.split(".");
  if (parts.length === 5) return { ok: false, message: "This is an encrypted token (JWE). Its contents can only be read with the key." };
  if (parts.length !== 3) return { ok: false, message: `A JWT has 3 parts separated by dots. This has ${parts.length}.` };
  const names = ["header", "payload"];
  const out: Record<string, unknown>[] = [];
  for (let i = 0; i < 2; i++) {
    let text: string;
    try {
      text = b64url(parts[i]);
    } catch {
      return { ok: false, message: `The ${names[i]} isn't valid base64url.` };
    }
    try {
      const v = JSON.parse(text);
      if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error();
      out.push(v);
    } catch {
      return { ok: false, message: `The ${names[i]} decodes, but isn't a JSON object.` };
    }
  }
  return { ok: true, jwt: { header: out[0], payload: out[1], signature: parts[2] } };
}

// ---------- Word count ----------

export type TextStats = { words: number; characters: number; noSpaces: number; sentences: number; paragraphs: number; lines: number; readingMinutes: number; speakingMinutes: number; top: [string, number][] };

const STOP = new Set("a an and are as at be but by for from has have i in is it its of on or that the this to was were will with you your".split(" "));

export function textStats(text: string): TextStats {
  const graphemes = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)];
  const words = [...new Intl.Segmenter(undefined, { granularity: "word" }).segment(text)].filter((s) => s.isWordLike).map((s) => s.segment.toLowerCase());
  const sentences = [...new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(text)].filter((s) => /[\p{L}\p{N}]/u.test(s.segment)).length;
  const counts = new Map<string, number>();
  for (const w of words) if (!STOP.has(w) && /\p{L}/u.test(w)) counts.set(w, (counts.get(w) ?? 0) + 1);
  return {
    words: words.length,
    characters: graphemes.length,
    noSpaces: graphemes.filter((g) => !/^\s+$/.test(g.segment)).length,
    sentences,
    paragraphs: text.split(/\n\s*\n/).filter((p) => p.trim()).length,
    lines: text ? text.split(/\r?\n/).length : 0,
    readingMinutes: words.length / 230,
    speakingMinutes: words.length / 140,
    top: [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8),
  };
}

// ---------- Passwords ----------

export const SETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  symbols: "!#$%&*+-=?@^_~.,:;",
} as const;
export type SetName = keyof typeof SETS;
const LOOKALIKE = /[Il1O0o]/g;

/** A uniform random integer below `max`, from the browser's cryptographic generator (no modulo bias). */
export function randomBelow(max: number, rand: (a: Uint32Array) => Uint32Array = (a) => crypto.getRandomValues(a)) {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  for (;;) {
    rand(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}

export function makePassword(length: number, sets: SetName[], noLookalikes: boolean, rand?: (a: Uint32Array) => Uint32Array) {
  const pools = sets.map((s) => (noLookalikes ? SETS[s].replace(LOOKALIKE, "") : SETS[s]));
  const all = pools.join("");
  if (!all || length < pools.length) return "";
  // One from each chosen set, the rest from all of them, then shuffle.
  const chars = pools.map((p) => p[randomBelow(p.length, rand)]);
  while (chars.length < length) chars.push(all[randomBelow(all.length, rand)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1, rand);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export function entropyBits(length: number, sets: SetName[], noLookalikes: boolean) {
  const size = sets.map((s) => (noLookalikes ? SETS[s].replace(LOOKALIKE, "") : SETS[s])).join("").length;
  return size ? Math.round(length * Math.log2(size)) : 0;
}
