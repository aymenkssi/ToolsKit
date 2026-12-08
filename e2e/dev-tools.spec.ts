import { test, expect, expectAccessible } from "./fixtures/test";

// The batch of small text and developer tools added in lot 1.

test.describe("Base64", () => {
  test("B64-H1 encodes UTF-8 and swaps back to the same text", async ({ page }) => {
    await page.goto("/tools/base64/");
    await expectAccessible(page);
    const text = page.getByRole("textbox", { name: "Text", exact: true });
    await text.fill("Crème brûlée 🍮");
    const out = page.getByRole("textbox", { name: "Base64", exact: true });
    await expect(out).toHaveValue(Buffer.from("Crème brûlée 🍮", "utf8").toString("base64"));
    await page.getByRole("button", { name: "Swap" }).click();
    await expect(page.getByRole("radio", { name: "Decode" })).toBeChecked();
    await expect(page.getByRole("textbox", { name: "Text", exact: true })).toHaveValue("Crème brûlée 🍮");
  });

  test("B64-N1 invalid Base64 is explained", async ({ page }) => {
    await page.goto("/tools/base64/");
    await page.getByText("Decode", { exact: true }).click();
    await page.getByRole("textbox", { name: "Base64", exact: true }).fill("not*base64");
    await expect(page.getByText(/This isn't Base64/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy" })).toBeDisabled();
  });
});

test.describe("Hash Generator", () => {
  test("HA-H1 known hashes of abc, and a pasted checksum matches", async ({ page }) => {
    await page.goto("/tools/hash-generator/");
    await expectAccessible(page);
    await page.getByRole("textbox", { name: "Text", exact: true }).fill("abc");
    await expect(page.getByRole("table", { name: "Hashes" }).getByRole("row", { name: /MD5/ })).toContainText("900150983cd24fb0d6963f7d28e17f72");
    await expect(page.getByRole("table", { name: "Hashes" }).getByRole("row", { name: /SHA-256/ })).toContainText("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    await page.getByLabel("Compare with (optional)").fill("BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD");
    await expect(page.getByText("Match: this is the SHA-256 of your input.")).toBeVisible();
  });
});

test.describe("Text Compare", () => {
  test("TD-H1 counts added and removed lines", async ({ page }) => {
    await page.goto("/tools/text-diff/");
    await expectAccessible(page);
    await page.getByRole("textbox", { name: "Original", exact: true }).fill("one\ntwo\nthree");
    await page.getByRole("textbox", { name: "Changed", exact: true }).fill("one\nTWO\nthree\nfour");
    await expect(page.getByText("2 lines added, 1 removed")).toBeVisible();
    await page.getByRole("textbox", { name: "Changed", exact: true }).fill("one\ntwo\nthree");
    await expect(page.getByText("The two texts are the same.")).toBeVisible();
  });
});

test.describe("JSON to YAML", () => {
  test("JY-H1 converts both ways and points at the broken line", async ({ page }) => {
    await page.goto("/tools/json-yaml/");
    await expectAccessible(page);
    await page.getByRole("textbox", { name: "JSON", exact: true }).fill('{"name": "atelino", "tags": ["pdf", "image"]}');
    await expect(page.getByRole("textbox", { name: "YAML", exact: true })).toHaveValue("name: atelino\ntags:\n  - pdf\n  - image\n");
    await page.getByText("YAML to JSON", { exact: true }).click();
    await page.getByRole("textbox", { name: "YAML", exact: true }).fill("a: 1\nb: [2, 3\n");
    await expect(page.getByText(/YAML line \d+, column \d+/)).toBeVisible();
  });
});

test.describe("Case, timestamp and colour", () => {
  test("CC-H1 shows every case at once", async ({ page }) => {
    await page.goto("/tools/case-converter/");
    await expectAccessible(page);
    await page.getByLabel("Your text").fill("hello big world");
    await expect(page.getByText("helloBigWorld", { exact: true })).toBeVisible();
    await expect(page.getByText("hello_big_world", { exact: true })).toBeVisible();
    await expect(page.getByText("HELLO BIG WORLD", { exact: true })).toBeVisible();
  });

  test("TS-H1 reads 0 as the Unix epoch", async ({ page }) => {
    await page.goto("/tools/timestamp-converter/");
    await expectAccessible(page);
    await page.getByLabel("Unix time or date").fill("0");
    await expect(page.getByRole("table", { name: "The same moment in several formats" }).getByRole("row", { name: /ISO 8601/ })).toContainText("1970-01-01T00:00:00.000Z");
  });

  test("CO-H1 converts a hex colour", async ({ page }) => {
    await page.goto("/tools/color-converter/");
    await expectAccessible(page);
    await page.getByRole("textbox", { name: "Colour" }).fill("#ff0000");
    await expect(page.getByText("rgb(255 0 0)").first()).toBeVisible();
  });
});

test.describe("French", () => {
  test("FR-B64 the tool page is translated", async ({ page }) => {
    await page.goto("/fr/tools/base64/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Encodeur et décodeur Base64");
    await expect(page.getByRole("radio", { name: "Décoder" })).toBeVisible();
    await expectAccessible(page);
  });
});
