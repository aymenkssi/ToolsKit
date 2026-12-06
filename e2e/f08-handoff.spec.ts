import { test, expect, expectAccessible } from "./fixtures/test";
import type { Page } from "@playwright/test";

// Next keeps the previous page mounted (hidden) after client navigation, so look inside the current tool.
const ws = (page: Page, tool: string) => page.getByRole("region", { name: `${tool} workspace` });

test.describe("F08 continue in another tool", () => {
  test("F08-H1 merged PDF goes straight into Compress PDF", async ({ page }) => {
    await page.goto("/tools/merge-pdf/");
    // No result yet: no Next row.
    await expect(page.getByText("Next, with this result:")).toHaveCount(0);
    await page.getByRole("button", { name: "Try two sample PDFs" }).click();
    await expect(page.getByText("5 pages").first()).toBeVisible();
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Merge and download" }).click();
    await dl;
    await expect(page.getByText("Next, with this result:")).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Compress it" }).click();
    await page.waitForURL(/\/tools\/compress-pdf\//);
    await expect(ws(page, "Compress PDF").getByText("merged.pdf")).toBeVisible();
    await expect(ws(page, "Compress PDF").getByText(/· 5 pages/)).toBeVisible();
    // The handoff id is removed from the address bar.
    expect(page.url()).not.toContain("from=");
  });

  test("F08-H2 JSON goes on to CSV, then back to the formatter", async ({ page }) => {
    await page.goto("/tools/json-formatter/");
    await page.getByLabel("Your JSON").fill('[{"name":"Ada","age":36},{"name":"Lin","age":29}]');
    await page.getByRole("button", { name: "Turn it into CSV" }).click();
    await page.waitForURL(/\/tools\/csv-json\//);
    await expect(ws(page, "CSV to JSON").getByLabel("Result")).toHaveValue("name,age\nAda,36\nLin,29");
  });

  test("F08-E1 reload after a handoff starts clean", async ({ page }) => {
    await page.goto("/tools/split-pdf/");
    await page.getByRole("button", { name: "Try a 6-page sample" }).click();
    await page.getByLabel("Pages", { exact: true }).fill("1-2");
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Split and download" }).click();
    expect((await dl).suggestedFilename()).toBe("sample-handbook-pages-1-2.pdf");
    await page.getByRole("button", { name: "Compress it" }).click();
    await page.waitForURL(/\/tools\/compress-pdf\//);
    await expect(ws(page, "Compress PDF").getByText("sample-handbook-pages-1-2.pdf")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Try a sample PDF" })).toBeVisible();
  });

  test("F08-N1 a used or made-up handoff id opens an empty tool", async ({ page }) => {
    await page.goto("/tools/compress-pdf/?from=00000000-0000-0000-0000-000000000000");
    await expect(page.getByRole("button", { name: "Try a sample PDF" })).toBeVisible();
    await expect.poll(() => page.url()).not.toContain("from=");
  });

  test("F08-E2 a zip of several PDFs isn't offered to the next tool", async ({ page }) => {
    await page.goto("/tools/split-pdf/");
    await page.getByRole("button", { name: "Try a 6-page sample" }).click();
    await page.getByRole("radio", { name: /Every page/ }).check();
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Split and download" }).click();
    expect((await dl).suggestedFilename()).toBe("sample-handbook-split.zip");
    await expect(page.getByText(/Done: 6 PDFs/)).toBeVisible();
    await expect(page.getByText("Next, with this result:")).toHaveCount(0);
  });
});
