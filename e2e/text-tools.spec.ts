import { readFileSync } from "node:fs";
import { test, expect, expectAccessible } from "./fixtures/test";

test.describe("CSV to JSON", () => {
  test("CJ-H1 quoted fields, accents and types", async ({ page }) => {
    await page.goto("/tools/csv-json/");
    await expectAccessible(page);
    const json = JSON.parse(await page.getByLabel("Result").inputValue());
    expect(json[0]).toEqual({ name: "Okafor, Ada", city: "Lagos", joined: "2021-04-02", active: true });
    expect(json[2].name).toBe("Søren");
    await expect(page.getByText(/3 rows, split on commas/)).toBeVisible();
  });

  test("CJ-E1 semicolons are detected; JSON goes back to CSV", async ({ page }) => {
    await page.goto("/tools/csv-json/");
    await page.getByRole("textbox", { name: "CSV", exact: true }).fill("a;b\n1;x");
    await expect(page.getByText(/split on semicolons/)).toBeVisible();
    await page.getByRole("button", { name: /Swap/ }).click();
    await expect(page.getByRole("radio", { name: "JSON → CSV" })).toBeChecked();
    // A textarea shows \r\n as \n; the download keeps \r\n (checked below).
    await expect(page.getByLabel("Result")).toHaveValue("a,b\n1,x");
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download data.csv" }).click();
    expect(readFileSync((await (await dl).path())!, "utf8")).toBe("a,b\r\n1,x");
  });

  test("CJ-N1 an unclosed quote is explained", async ({ page }) => {
    await page.goto("/tools/csv-json/");
    await page.getByRole("textbox", { name: "CSV", exact: true }).fill('a,b\n"oops,1');
    await expect(page.getByText(/never closed/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy" })).toBeDisabled();
    await expectAccessible(page);
  });
});

test.describe("JWT Decoder", () => {
  test("JW-H1 example decodes with claims in plain words", async ({ page }) => {
    await page.goto("/tools/jwt-decoder/");
    await expectAccessible(page);
    await expect(page.getByText("HS256", { exact: true })).toBeVisible();
    await expect(page.getByText('"sub": "user-42"')).toBeVisible();
    await expect(page.getByRole("rowheader", { name: /Expires/ })).toBeVisible();
    await expect(page.getByText("Expired", { exact: true })).toBeVisible();
  });

  test("JW-N1 a broken token says what is wrong", async ({ page }) => {
    await page.goto("/tools/jwt-decoder/");
    await page.getByLabel("Token").fill("not-a-token");
    await expect(page.getByText(/has 3 parts/)).toBeVisible();
    await expectAccessible(page);
  });
});

test.describe("Regex Tester", () => {
  test("RX-H1 matches are highlighted and listed with groups", async ({ page }) => {
    await page.goto("/tools/regex-tester/");
    await expectAccessible(page);
    await expect(page.getByText("2 matches")).toBeVisible();
    await expect(page.locator("mark")).toHaveText(["ada@example.com", "grace@navy.com"]);
    await expect(page.getByRole("cell", { name: "1: ada 2: example" })).toBeVisible();
    await page.getByLabel("All matches").uncheck();
    await expect(page.getByText("1 match", { exact: true })).toBeVisible();
  });

  test("RX-N1 invalid pattern and runaway pattern", async ({ page }) => {
    await page.goto("/tools/regex-tester/");
    await page.getByLabel("Pattern").fill("(unclosed");
    await expect(page.getByText(/Unterminated group/)).toBeVisible();
    await page.getByLabel("Pattern").fill("(a+)+$");
    await page.getByLabel("Test text").fill("a".repeat(40) + "!");
    await expect(page.getByText(/Stopped after/)).toBeVisible({ timeout: 5000 });
    // The page stays usable and the next pattern runs.
    await page.getByLabel("Pattern").fill("a");
    await expect(page.getByText("40 matches")).toBeVisible();
  });
});

test.describe("Word Counter", () => {
  test("WC-H1 counts words, emoji and other scripts", async ({ page }) => {
    await page.goto("/tools/word-counter/");
    await expectAccessible(page);
    await page.getByLabel("Your text").fill("The cat sat. The cat ran! 👍🏽\n\nCafé time.");
    const stat = (k: string) => page.locator("dt", { hasText: new RegExp(`^${k}$`) }).locator("xpath=following-sibling::dd");
    await expect(stat("Words")).toHaveText("8");
    await expect(stat("Sentences")).toHaveText("3");
    await expect(stat("Paragraphs")).toHaveText("2");
    await expect(page.getByText("cat ×2")).toBeVisible();
  });
});

test.describe("Password Generator", () => {
  test("PW-H1 length and character sets are honoured", async ({ page }) => {
    await page.goto("/tools/password-generator/");
    await expectAccessible(page);
    const out = page.getByLabel("Generated password");
    await expect(out).toHaveText(/^.{20}$/);
    const first = await out.textContent();
    await page.getByRole("button", { name: "New password" }).click();
    await expect(out).not.toHaveText(first!);
    await page.getByLabel("Symbols").uncheck();
    await page.getByLabel("Uppercase").uncheck();
    await expect(out).toHaveText(/^[a-z0-9]{20}$/);
    await page.getByLabel("Length").fill("64");
    await expect(out).toHaveText(/^[a-z0-9]{64}$/);
  });

  test("PW-N1 no character sets", async ({ page }) => {
    await page.goto("/tools/password-generator/");
    for (const l of ["Lowercase", "Uppercase", "Numbers", "Symbols"]) await page.getByLabel(l).uncheck();
    await expect(page.getByText("Pick at least one kind of character.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy" })).toBeDisabled();
    await expectAccessible(page);
  });
});

test.describe("QR Code Maker", () => {
  test("QR-H1 PNG and SVG downloads", async ({ page }) => {
    await page.goto("/tools/qr-code/");
    await expectAccessible(page);
    await expect(page.getByRole("img", { name: /QR code for: https:\/\/example.com\/menu/ })).toBeVisible();
    let dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "PNG" }).click();
    const png = readFileSync((await (await dl).path())!);
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(512);
    dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "SVG" }).click();
    expect(readFileSync((await (await dl).path())!, "utf8")).toContain("<svg");
  });

  test("QR-N1 too much text, and colours that won't scan", async ({ page }) => {
    await page.goto("/tools/qr-code/");
    await page.getByLabel("Text or link").fill("x".repeat(3500));
    await expect(page.getByText(/too much text/)).toBeVisible();
    await expect(page.getByRole("button", { name: "PNG" })).toBeDisabled();
    await page.getByLabel("Text or link").fill("hi");
    await page.getByLabel("Code colour").fill("#eeeeee");
    await expect(page.getByText(/too close/)).toBeVisible();
  });

  test("QR-E1 a pasted link on home opens the QR maker", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/");
    await page.evaluate(() => navigator.clipboard.writeText("https://example.org/a"));
    await page.getByRole("button", { name: "Paste" }).click();
    await page.waitForURL("**/tools/qr-code/");
    await expect(page.getByLabel("Text or link")).toHaveValue("https://example.org/a");
  });
});
