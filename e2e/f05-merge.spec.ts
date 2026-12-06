import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { test, expect, expectAccessible } from "./fixtures/test";
import { encryptedPdf, pdf, png, raw } from "./fixtures/files";
import type { Page } from "@playwright/test";

async function addFiles(page: Page, files: string[]) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose files" }).click();
  await (await chooser).setFiles(files);
}

async function pagesOf(path: string) {
  const doc = await PDFDocument.load(readFileSync(path));
  return doc.getPages().map((p) => Math.round(p.getWidth()));
}

test.describe("F05 merge PDFs", () => {
  test("F05-H1 two files merge in list order and download", async ({ page }) => {
    await page.goto("/tools/merge-pdf/");
    await expectAccessible(page);
    // Different page widths let us check the order in the output.
    const a = await pdf("f05-a.pdf", 2);
    const big = await (async () => {
      const d = await PDFDocument.create();
      d.addPage([400, 400]);
      return raw("f05-wide.pdf", Buffer.from(await d.save()));
    })();
    await addFiles(page, [a, big]);
    await expect(page.getByText("3 pages", { exact: false }).first()).toBeVisible();
    await expectAccessible(page);
    // Move the wide one to the top.
    await page.getByRole("button", { name: "Move f05-wide.pdf up" }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Merge and download" }).click();
    const d = await download;
    expect(d.suggestedFilename()).toBe("merged.pdf");
    expect(await pagesOf((await d.path())!)).toEqual([400, 200, 200]);
    await expect(page.getByText(/Done: 3 pages/)).toBeVisible();
  });

  test("F05-E1 one file is not enough", async ({ page }) => {
    await page.goto("/tools/merge-pdf/");
    await addFiles(page, [await pdf("f05-only.pdf", 1)]);
    await expect(page.getByText("Add at least one more PDF to merge.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Merge and download" })).toBeDisabled();
  });

  test("F05-E2 sample files work with no files of your own", async ({ page }) => {
    await page.goto("/tools/merge-pdf/");
    await page.getByRole("button", { name: "Try two sample PDFs" }).click();
    await expect(page.getByRole("list", { name: "Files to merge" }).getByRole("listitem")).toHaveCount(2);
    await expect(page.getByText("5 pages", { exact: false }).first()).toBeVisible();
  });

  test("F05-E3 double click on merge downloads once", async ({ page }) => {
    await page.goto("/tools/merge-pdf/");
    await addFiles(page, [await pdf("f05-d1.pdf", 1), await pdf("f05-d2.pdf", 1)]);
    await expect(page.getByText("2 pages", { exact: false }).first()).toBeVisible();
    let downloads = 0;
    page.on("download", () => downloads++);
    await page.getByRole("button", { name: "Merge and download" }).dblclick();
    await expect(page.getByText(/Done: 2 pages/)).toBeVisible();
    await page.waitForTimeout(500);
    expect(downloads).toBe(1);
  });

  test("F05-E4 keyboard only: sample, reorder, merge", async ({ page }) => {
    await page.goto("/tools/merge-pdf/");
    await page.getByRole("button", { name: "Try two sample PDFs" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("5 pages", { exact: false }).first()).toBeVisible();
    await page.getByRole("button", { name: "Move sample-a.pdf down" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("list", { name: "Files to merge" }).getByRole("listitem").first()).toContainText("sample-b.pdf");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Merge and download" }).focus();
    await page.keyboard.press("Enter");
    expect(await pagesOf((await (await download).path())!)).toHaveLength(5);
  });

  test("F05-E5 works offline once the page has loaded", async ({ page, context, guard }) => {
    guard.allowConsole(/ERR_INTERNET_DISCONNECTED|Failed to (load|fetch)/);
    await page.goto("/tools/merge-pdf/");
    await expect(page.getByRole("button", { name: "Try two sample PDFs" })).toBeVisible();
    // "Loaded" includes the PDF worker, which starts fetching its code on mount.
    await page.waitForLoadState("networkidle");
    await context.setOffline(true);
    await addFiles(page, [await pdf("f05-o1.pdf", 1), await pdf("f05-o2.pdf", 2)]);
    await expect(page.getByText("3 pages", { exact: false }).first()).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Merge and download" }).click();
    expect(await pagesOf((await (await download).path())!)).toHaveLength(3);
  });

  test("F05-N1 a damaged PDF is flagged and blocks the merge", async ({ page }) => {
    await page.goto("/tools/merge-pdf/");
    await addFiles(page, [await pdf("f05-ok.pdf", 1), raw("f05-bad.pdf", "%PDF-1.4 not really")]);
    await expect(page.getByText(/couldn't be read as a PDF/)).toBeVisible();
    await expect(page.getByText("Remove the files marked in red to continue.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Merge and download" })).toBeDisabled();
    await page.getByRole("button", { name: "Remove f05-bad.pdf" }).click();
    await expect(page.getByText("Add at least one more PDF to merge.")).toBeVisible();
  });

  test("F05-N2 a password-protected PDF says so", async ({ page }) => {
    await page.goto("/tools/merge-pdf/");
    await addFiles(page, [await pdf("f05-fine.pdf", 1), await encryptedPdf("f05-locked.pdf")]);
    await expect(page.getByText(/password-protected/)).toBeVisible();
  });

  test("F05-N3 a non-PDF dropped on the tool is refused", async ({ page }) => {
    await page.goto("/tools/merge-pdf/");
    await addFiles(page, [png("f05-pic.png")]);
    await expect(page.getByText("That file type isn't supported here").first()).toBeVisible();
    await expect(page.getByRole("list", { name: "Files to merge" })).toHaveCount(0);
  });
});
