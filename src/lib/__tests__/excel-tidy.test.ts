import { describe, expect, it } from "vitest";
import { tidy } from "../../tools/excel-to-pdf";

describe("Excel to PDF", () => {
  it("drops empty rows and empty columns on the right", () => {
    expect(tidy([["a", null, null], [null, null, null], ["b", 2, ""], [null, null, null]])).toEqual([["a", null], ["b", 2]]);
    expect(tidy([[null], []])).toEqual([]);
  });
});
