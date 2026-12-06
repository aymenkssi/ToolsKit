import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { test, expect, expectAccessible } from "./fixtures/test";
import { bloatedPdf, encryptedPdf, photoPdf, raw } from "./fixtures/files";

const pdfIn = (page: import("@playwright/test").Page) => page.locator('input[type="file"]').first();

test.describe("Compress PDF", () => {
  test("CP-H1 Tidy removes dead weight and keeps every page", async ({ page }) => {
    await page.goto("/tools/compress-pdf/");
    await expectAccessible(page);
    await pdfIn(page).setInputFiles(await bloatedPdf("bloated.pdf"));
    await expect(page.getByText("· 3 pages")).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Compress", exact: true }).click();
    await expect(page.getByText(/−\d+%/)).toBeVisible();
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: /^Download/ }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toBe("bloated-compressed.pdf");
    const out = await PDFDocument.load(readFileSync((await d.path())!));
    expect(out.getPageCount()).toBe(3);
    expect(readFileSync((await d.path())!).length).toBeLessThan(50_000);
  });

  test("CP-H2 Squeeze turns an image-heavy PDF into a much smaller one", async ({ page }) => {
    await page.goto("/tools/compress-pdf/");
    const file = await photoPdf("photo.pdf");
    await pdfIn(page).setInputFiles(file);
    await page.getByRole("radio", { name: /Squeeze/ }).check();
    await page.getByRole("radio", { name: /Smallest/ }).check();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Compress", exact: true }).click();
    await expect(page.getByText(/−\d+%/)).toBeVisible({ timeout: 30_000 });
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: /^Download/ }).click();
    const bytes = readFileSync((await (await dl).path())!);
    expect(bytes.length).toBeLessThan(readFileSync(file).length / 3);
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });

  test("CP-E1 squeezing a text-only PDF says it can't help, and offers no download", async ({ page }) => {
    await page.goto("/tools/compress-pdf/");
    await page.getByRole("button", { name: "Try a sample PDF" }).click();
    await page.getByRole("radio", { name: /Squeeze/ }).check();
    await page.getByRole("button", { name: "Compress", exact: true }).click();
    await expect(page.getByText(/already compact/)).toBeVisible();
    await expect(page.getByRole("button", { name: /^Download/ })).toHaveCount(0);
  });

  test("CP-N1 password-protected and fake PDFs are refused with a reason", async ({ page }) => {
    await page.goto("/tools/compress-pdf/");
    await pdfIn(page).setInputFiles(await encryptedPdf("locked.pdf"));
    await expect(page.getByText(/password-protected/)).toBeVisible();
    await pdfIn(page).setInputFiles(raw("fake.pdf", "%PDF-1.7 not really"));
    await expect(page.getByText(/couldn't be read as a PDF/)).toBeVisible();
  });
});

test.describe("Split PDF", () => {
  test("SP-H1 ranges become a zip of PDFs with the right pages", async ({ page }) => {
    await page.goto("/tools/split-pdf/");
    await page.getByRole("button", { name: "Try a 6-page sample" }).click();
    await expectAccessible(page);
    await page.getByLabel("Pages", { exact: true }).fill("1-2, 4, 5-");
    await expect(page.getByText("You'll get 3 PDFs")).toBeVisible();
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Split and download" }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toBe("sample-handbook-split.zip");
    const files = unzipSync(readFileSync((await d.path())!));
    expect(Object.keys(files).sort()).toEqual(["sample-handbook-page-4.pdf", "sample-handbook-pages-1-2.pdf", "sample-handbook-pages-5-6.pdf"]);
    const counts = await Promise.all(Object.keys(files).sort().map(async (k) => (await PDFDocument.load(files[k])).getPageCount()));
    expect(counts).toEqual([1, 2, 2]);
  });

  test("SP-N1 bad ranges explain themselves and block the button", async ({ page }) => {
    await page.goto("/tools/split-pdf/");
    await page.getByRole("button", { name: "Try a 6-page sample" }).click();
    const input = page.getByLabel("Pages", { exact: true });
    for (const [value, msg] of [["9", /goes past the end/], ["4-2", /runs backwards/], ["two", /isn't a page or a range/]] as const) {
      await input.fill(value);
      await expect(page.getByText(msg)).toBeVisible();
      await expect(input).toHaveAttribute("aria-invalid", "true");
      await expect(page.getByRole("button", { name: "Split and download" })).toBeDisabled();
    }
    await expectAccessible(page);
  });

  test("SP-E1 fixed size by keyboard only", async ({ page }) => {
    await page.goto("/tools/split-pdf/");
    await page.getByRole("button", { name: "Try a 6-page sample" }).focus();
    await page.keyboard.press("Enter");
    await page.getByRole("radio", { name: /Pick pages/ }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("radio", { name: /Fixed size/ })).toBeChecked();
    await page.getByLabel("Pages per file").fill("4");
    await expect(page.getByText("You'll get 2 PDFs")).toBeVisible();
  });
});
