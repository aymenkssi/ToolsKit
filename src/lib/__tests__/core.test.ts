import { describe, expect, it } from "vitest";
import { locateJsonError } from "../json-locate";
import { validateRegistry, TOOLS } from "../registry";
import { sniffBytes, sniffText } from "../route";
import { searchTools } from "../search";

describe("locateJsonError", () => {
  it("returns null for valid JSON", () => {
    for (const s of ['{"a":1}', "[1,2,3]", '"x"', "null", '{"a":{"b":[true,false,-1.5e3]}}', '"\\u00e9\\n"']) expect(locateJsonError(s)).toBeNull();
  });
  it("agrees with JSON.parse on what is valid", () => {
    const cases = ['{"a":1,}', "[1,]", "{a:1}", "{'a':1}", '{"a" 1}', "01", "1.", '"open', "[1 2]", "{} x", "", "tru", '"\t"'];
    for (const s of cases) {
      expect(() => JSON.parse(s)).toThrow();
      expect(locateJsonError(s)).not.toBeNull();
    }
  });
  it("points at the trailing comma", () => {
    const r = locateJsonError('{"a": 1,\n "b": [1,2,],\n}');
    expect(r).toMatchObject({ line: 2, column: 12, message: "Remove the comma before ]" });
  });
  it("explains single quotes", () => {
    expect(locateJsonError("{'a': 1}")?.message).toMatch(/double quotes/);
  });
});

describe("registry", () => {
  it("has no broken links", () => expect(validateRegistry()).toEqual([]));
  it("every tool has content", () => {
    for (const t of TOOLS) {
      expect(t.steps.length).toBeGreaterThan(0);
      expect(t.faq.length).toBeGreaterThan(0);
    }
  });
});

describe("sniffing", () => {
  it("recognises file signatures", () => {
    expect(sniffBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]))).toBe("application/pdf");
    expect(sniffBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffBytes(new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]))).toBe("image/webp");
    expect(sniffBytes(new Uint8Array([1, 2, 3]))).toBeNull();
  });
  it("recognises pasted text", () => {
    expect(sniffText('{"a":1}')).toBe("json");
    expect(sniffText("eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc")).toBe("jwt");
    expect(sniffText("https://example.com/x")).toBe("url");
    expect(sniffText("a,b\n1,2\n3,4")).toBe("csv");
    expect(sniffText("hello there")).toBeNull();
    expect(sniffText("{not json")).toBeNull();
  });
});

describe("search", () => {
  it("finds tools by synonym and typo", () => {
    expect(searchTools("shrink").slice(0, 3).map((t) => t.slug)).toEqual(expect.arrayContaining(["image-compressor", "compress-pdf"]));
    expect(searchTools("combine pdf")[0]?.slug).toBe("merge-pdf");
    expect(searchTools("jsno")[0]?.slug).toBe("json-formatter");
  });
  it("returns nothing for nonsense", () => expect(searchTools("zzqqxx")).toEqual([]));
});

import { isKnownPath } from "../paths";
describe("isKnownPath", () => {
  it("knows real pages", () => {
    for (const p of ["/", "/pdf/", "/tools/merge-pdf/", "/all-tools/", "/about"]) expect(isKnownPath(p), p).toBe(true);
  });
  it("rejects unknown ones, including empty categories and extra segments", () => {
    for (const p of ["/nope/", "/social/", "/tools/", "/tools/abc/", "/pdf/extra/", "/tools/merge-pdf/extra/"]) expect(isKnownPath(p), p).toBe(false);
  });
});
