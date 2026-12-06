import { createHash, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  base64Decode, base64Encode, changeCase, contrast, diffLines, htmlDecode, htmlEncode, lorem, md5, parseColor, parseInBase,
  parseTime, processLines, seeded, slugify, toBase, toHex, toHslString, toOklchString, toRgbString, urlDecode, urlEncode, urlParts, uuidV4, uuidV7,
} from "../convert";

const out = (r: { ok: boolean; output?: string }): string => (r.ok ? (r.output ?? "") : "ERR");

describe("base64", () => {
  it("round-trips UTF-8 text like Node does", () => {
    for (const s of ["", "hello", "Crème brûlée 🍮", "a".repeat(100_000)]) {
      expect(out(base64Encode(s))).toBe(Buffer.from(s).toString("base64"));
      expect(out(base64Decode(Buffer.from(s).toString("base64")))).toBe(s);
    }
  });
  it("handles URL-safe, missing padding, line breaks and data: prefixes", () => {
    const s = "??>>subjects";
    const url = out(base64Encode(s, true));
    expect(url).toBe(Buffer.from(s).toString("base64url"));
    expect(out(base64Decode(url))).toBe(s);
    expect(out(base64Decode("aGVs\nbG8"))).toBe("hello");
    expect(out(base64Decode("data:text/plain;base64,aGVsbG8="))).toBe("hello");
  });
  it("explains bad input and binary data", () => {
    expect(base64Decode("abc$").ok).toBe(false);
    expect(base64Decode("a").ok).toBe(false);
    expect(base64Decode(Buffer.from([0xff, 0xfe, 0x00, 0x81]).toString("base64")).ok).toBe(false);
  });
});

describe("url", () => {
  it("encodes a component or a whole address", () => {
    expect(out(urlEncode("a b&c=d/é", "component"))).toBe("a%20b%26c%3Dd%2F%C3%A9");
    expect(out(urlEncode("https://x.fr/a b?q=é", "uri"))).toBe("https://x.fr/a%20b?q=%C3%A9");
    expect(out(urlEncode("a b", "component", true))).toBe("a+b");
  });
  it("decodes, with + as space when asked", () => {
    expect(out(urlDecode("a%20b%2Bc"))).toBe("a b+c");
    expect(out(urlDecode("a+b", true))).toBe("a b");
    expect(urlDecode("100%").ok).toBe(false);
  });
  it("lists the parameters of an address", () => {
    const p = urlParts("https://shop.example/search?q=caf%C3%A9&page=2#top");
    expect(p?.host).toBe("shop.example");
    expect(p?.params).toEqual([["q", "café"], ["page", "2"]]);
    expect(urlParts("not a url")).toBeNull();
  });
});

describe("html entities", () => {
  it("escapes the characters that matter, and optionally everything outside ASCII", () => {
    expect(out(htmlEncode(`<a href="x">Tom & 'Jerry'</a>`))).toBe("&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jerry&#39;&lt;/a&gt;");
    expect(out(htmlEncode("café 🍮", true))).toBe("caf&#233; &#127854;");
  });
  it("decodes numeric and named entities but leaves tags and unknown names", () => {
    expect(out(htmlDecode("&lt;b&gt; &#233;&#x1F36E; &amp;amp; &bogus; <i>"))).toBe("<b> é🍮 &amp; &bogus; <i>");
    expect(out(htmlDecode("&#0; &#xD800;"))).toBe("� �");
  });
});

describe("case", () => {
  const c = (s: string, k: Parameters<typeof changeCase>[1]) => out(changeCase(s, k));
  it("splits words the same way whatever the input style", () => {
    for (const s of ["user account ID", "userAccountId", "UserAccountID", "user_account_id", "user-account-id"]) {
      expect(c(s, "snake")).toBe("user_account_id");
      expect(c(s, "camel")).toBe("userAccountId");
    }
  });
  it("does the rest", () => {
    expect(c("hello wide world", "pascal")).toBe("HelloWideWorld");
    expect(c("hello wide world", "constant")).toBe("HELLO_WIDE_WORLD");
    expect(c("hello wide world", "kebab")).toBe("hello-wide-world");
    expect(c("hello wide world", "dot")).toBe("hello.wide.world");
    expect(c("the ÉTÉ is here. so it is!", "sentence")).toBe("The été is here. So it is!");
    expect(c("l'été à paris", "title")).toBe("L'Été À Paris");
    expect(c("a\nb", "upper")).toBe("A\nB");
  });
});

describe("slug", () => {
  const o = { separator: "-" as const, lowercase: true, maxLength: 0 };
  it("removes accents and punctuation", () => {
    expect(out(slugify("Crème brûlée : la recette !", o))).toBe("creme-brulee-la-recette");
    expect(out(slugify("Straße & Œuvre", o))).toBe("strasse-and-oeuvre");
    expect(out(slugify("  --Hello__World--  ", { ...o, separator: "_" }))).toBe("hello_world");
  });
  it("cuts at a word boundary and keeps one slug per line", () => {
    expect(out(slugify("one two three four five", { ...o, maxLength: 12 }))).toBe("one-two");
    expect(out(slugify("A b\n\nC d", o))).toBe("a-b\n\nc-d");
  });
});

describe("lines", () => {
  const base = { trim: false, removeEmpty: false, dedupe: false, ignoreCase: false, sort: "none" as const };
  it("dedupes, keeping the first, and counts what went", () => {
    const r = processLines("b\na\nB\nb\n", { ...base, dedupe: true });
    expect(r.output).toBe("b\na\nB");
    expect([r.before, r.after, r.removed]).toEqual([4, 3, 1]);
    expect(processLines("b\na\nB", { ...base, dedupe: true, ignoreCase: true }).output).toBe("b\na");
  });
  it("sorts naturally and trims", () => {
    expect(processLines("item 10\nitem 2\nitem 1", { ...base, sort: "natural" }).output).toBe("item 1\nitem 2\nitem 10");
    expect(processLines("  x \n\n y", { ...base, trim: true, removeEmpty: true }).output).toBe("x\ny");
    expect(processLines("a\nb\nc", { ...base, sort: "reverse" }).output).toBe("c\nb\na");
    const shuffled = processLines("1\n2\n3\n4\n5", { ...base, sort: "shuffle" }, seeded(1)).output.split("\n");
    expect([...shuffled].sort()).toEqual(["1", "2", "3", "4", "5"]);
  });
});

describe("diff", () => {
  const show = (d: ReturnType<typeof diffLines>) => d!.map((l) => ({ same: " ", add: "+", del: "-" })[l.kind] + l.text).join("|");
  it("finds the smallest set of changes", () => {
    expect(show(diffLines("a\nb\nc", "a\nx\nc"))).toBe(" a|-b|+x| c");
    expect(show(diffLines("", "a"))).toBe("+a");
    expect(show(diffLines("a", ""))).toBe("-a");
    expect(show(diffLines("same", "same"))).toBe(" same");
    expect(diffLines("", "")).toEqual([]);
  });
  it("numbers lines on each side", () => {
    const d = diffLines("a\nb", "z\na\nb")!;
    expect(d.map((l) => [l.kind, l.a, l.b])).toEqual([["add", undefined, 1], ["same", 1, 2], ["same", 2, 3]]);
  });
  it("rebuilds both texts from the diff on random input", () => {
    const rand = seeded(7);
    for (let t = 0; t < 200; t++) {
      const gen = () => Array.from({ length: Math.floor(rand() * 12) }, () => "abcd"[Math.floor(rand() * 4)]).join("\n");
      const a = gen(), b = gen();
      const d = diffLines(a, b)!;
      expect(d.filter((l) => l.kind !== "add").map((l) => l.text).join("\n")).toBe(a);
      expect(d.filter((l) => l.kind !== "del").map((l) => l.text).join("\n")).toBe(b);
    }
  });
  it("gives up on texts that differ too much", () => {
    const a = Array.from({ length: 100 }, (_, i) => `a${i}`).join("\n");
    const b = Array.from({ length: 100 }, (_, i) => `b${i}`).join("\n");
    expect(diffLines(a, b, 50)).toBeNull();
  });
});

describe("number bases", () => {
  it("reads prefixes and separators and converts big numbers exactly", () => {
    const r = parseInBase("0xFF_FF", 16);
    expect(r.ok && r.value).toBe(BigInt(65535));
    const big = parseInBase("123456789012345678901234567890", 10);
    expect(big.ok && toBase(big.value, 16)).toBe("18ee90ff6c373e0ee4e3f0ad2");
    const neg = parseInBase("-1010", 2);
    expect(neg.ok && neg.value).toBe(BigInt(-10));
  });
  it("names the bad digit", () => {
    const r = parseInBase("129", 8);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.vars).toEqual({ char: "9", base: 8 });
  });
});

describe("time", () => {
  it("guesses seconds, milliseconds and microseconds", () => {
    const s = parseTime("1765000000");
    expect(s.ok && s.read).toBe("seconds");
    expect(s.ok && s.date.toISOString()).toBe("2025-12-06T05:46:40.000Z");
    const ms = parseTime("1765000000000");
    expect(ms.ok && ms.read).toBe("milliseconds");
    const us = parseTime("1765000000000000");
    expect(us.ok && us.date.getTime()).toBe(1765000000000);
    const d = parseTime("2026-12-07T14:30:00Z");
    expect(d.ok && d.date.getTime()).toBe(Date.UTC(2026, 11, 7, 14, 30));
    expect(parseTime("next tuesday").ok).toBe(false);
  });
});

describe("colour", () => {
  it("reads and writes the usual formats", () => {
    const c = parseColor("#7a2f6b")!;
    expect(c).toEqual({ r: 122, g: 47, b: 107, a: 1 });
    expect(toHex(c)).toBe("#7a2f6b");
    expect(toRgbString(c)).toBe("rgb(122 47 107)");
    expect(toHslString(c)).toBe("hsl(312 44% 33%)");
    expect(parseColor("rgb(122, 47, 107)")).toEqual(c);
    // Whole-number HSL is a little lossy: within one step per channel.
    const back = parseColor("hsl(312 44% 33%)")!;
    expect(Math.abs(back.r - c.r) + Math.abs(back.g - c.g) + Math.abs(back.b - c.b)).toBeLessThanOrEqual(3);
    expect(toHex(parseColor("hsl(0 100% 50%)")!)).toBe("#ff0000");
    expect(parseColor("#f00")).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(toHex(parseColor("rgb(0 0 0 / 50%)")!)).toBe("#00000080");
    expect(parseColor("banana")).toBeNull();
  });
  it("matches known OKLCH and contrast values", () => {
    expect(toOklchString(parseColor("#ffffff")!)).toBe("oklch(100% 0 0)");
    expect(toOklchString(parseColor("#ff0000")!)).toBe("oklch(62.8% 0.258 29.2)");
    expect(contrast(parseColor("#000")!, parseColor("#fff")!)).toBeCloseTo(21, 5);
    expect(contrast(parseColor("#767676")!, parseColor("#fff")!)).toBeCloseTo(4.54, 2);
  });
});

describe("uuid", () => {
  it("sets the version and variant bits", () => {
    for (let i = 0; i < 50; i++) {
      expect(uuidV4()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(uuidV7()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
  });
  it("puts the time first in v7, so IDs sort by time", () => {
    const zero = () => new Uint8Array(16);
    expect(uuidV7(0x0189abcdef12, zero)).toBe("0189abcd-ef12-7000-8000-000000000000");
    expect(uuidV7(1000) < uuidV7(2000)).toBe(true);
  });
});

describe("md5", () => {
  it("matches the RFC examples and Node on random data", () => {
    const enc = (s: string) => new TextEncoder().encode(s);
    expect(md5(enc(""))).toBe("d41d8cd98f00b204e9800998ecf8427e");
    expect(md5(enc("The quick brown fox jumps over the lazy dog"))).toBe("9e107d9d372bb6826bd81d3542a419d6");
    for (const n of [1, 55, 56, 63, 64, 65, 1000, 100_000]) {
      const b = randomBytes(n);
      expect(md5(new Uint8Array(b))).toBe(createHash("md5").update(b).digest("hex"));
    }
  });
});

describe("lorem", () => {
  it("makes the amount asked for", () => {
    expect(lorem(5, "words", true, seeded(1))).toBe("Lorem ipsum dolor sit amet");
    expect(lorem(12, "words", false, seeded(1)).split(" ")).toHaveLength(12);
    expect(lorem(3, "paragraphs", true, seeded(2)).split("\n\n")).toHaveLength(3);
    expect(lorem(3, "paragraphs", true, seeded(2)).startsWith("Lorem ipsum dolor sit amet, consectetur adipiscing elit.")).toBe(true);
    expect(lorem(4, "sentences", false, seeded(3)).match(/\./g)).toHaveLength(4);
  });
});
