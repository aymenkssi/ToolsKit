import { test, expect, expectAccessible } from "./fixtures/test";

test.describe("F07 format JSON", () => {
  test("F07-H1 example is valid and the output is live", async ({ page }) => {
    await page.goto("/tools/json-formatter/");
    await expect(page.getByText(/^Valid JSON/)).toBeVisible();
    await expectAccessible(page);
    await page.getByLabel("Your JSON").fill('{"a":[1,2]}');
    await expect(page.getByLabel("Result")).toHaveValue('{\n  "a": [\n    1,\n    2\n  ]\n}');
  });

  test("F07-E1 layouts: 4 spaces, tabs, minify", async ({ page }) => {
    await page.goto("/tools/json-formatter/");
    await page.getByLabel("Your JSON").fill('{ "a" : 1 }');
    await page.getByLabel("Layout").selectOption("4");
    await expect(page.getByLabel("Result")).toHaveValue('{\n    "a": 1\n}');
    await page.getByLabel("Layout").selectOption("tab");
    await expect(page.getByLabel("Result")).toHaveValue('{\n\t"a": 1\n}');
    await page.getByLabel("Layout").selectOption("min");
    await expect(page.getByLabel("Result")).toHaveValue('{"a":1}');
  });

  test("F07-E2 empty input is neutral, not an error", async ({ page }) => {
    await page.goto("/tools/json-formatter/");
    await page.getByLabel("Your JSON").fill("");
    await expect(page.getByText("Paste or type JSON to start.")).toBeVisible();
    await expect(page.getByLabel("Your JSON")).not.toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("button", { name: "Copy" })).toBeDisabled();
  });

  test("F07-E3 accents and emoji survive", async ({ page }) => {
    await page.goto("/tools/json-formatter/");
    await page.getByLabel("Your JSON").fill('{"naïve":"日本語 🎉"}');
    await page.getByLabel("Layout").selectOption("min");
    await expect(page.getByLabel("Result")).toHaveValue('{"naïve":"日本語 🎉"}');
  });

  test("F07-E4 a 3 MB document formats without freezing", async ({ page }) => {
    await page.goto("/tools/json-formatter/");
    const big = JSON.stringify(Array.from({ length: 30_000 }, (_, i) => ({ id: i, name: `item ${i}`, tags: ["a", "b"], ok: i % 2 === 0 })));
    const t0 = Date.now();
    await page.getByLabel("Your JSON").fill(big);
    await expect(page.getByText(/^Valid JSON · \d/)).toBeVisible({ timeout: 10_000 });
    expect(Date.now() - t0).toBeLessThan(10_000);
  });

  test("F07-E5 copy and download", async ({ page, context, baseURL }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
    await page.goto("/tools/json-formatter/");
    await page.getByLabel("Your JSON").fill('{"x":1}');
    await page.getByRole("button", { name: "Copy" }).click();
    await expect(page.getByText("Copied to clipboard")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('{\n  "x": 1\n}');
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download" }).click();
    expect((await download).suggestedFilename()).toBe("formatted.json");
  });

  test("F07-N1 broken JSON points to line and column", async ({ page }) => {
    await page.goto("/tools/json-formatter/");
    await page.getByLabel("Your JSON").fill('{"a": 1,\n "b": [1,2,],\n}');
    await expect(page.getByText("Line 2, column 12: Remove the comma before ]")).toBeVisible();
    await expect(page.getByLabel("Your JSON")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("button", { name: "Download" })).toBeDisabled();
    await expectAccessible(page);
  });
});
