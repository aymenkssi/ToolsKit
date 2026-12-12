import { test, expect } from "./fixtures/test";
import { pdf, png, raw } from "./fixtures/files";

test.describe("F01 drop a file on the home page", () => {
  test("F01-H1 two PDFs open Merge PDF with both files queued", async ({ page }) => {
    const a = await pdf("f01-a.pdf", 2);
    const b = await pdf("f01-b.pdf", 3);
    await page.goto("/");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choose files" }).click();
    await (await chooser).setFiles([a, b]);
    await expect(page).toHaveURL(/\/tools\/merge-pdf\/$/);
    await expect(page.getByRole("heading", { level: 1, name: "Merge PDF" })).toBeVisible();
    await expect(page.getByText("5 pages", { exact: false }).first()).toBeVisible();
    await expect(page.getByRole("list", { name: "Files to merge" }).getByRole("listitem")).toHaveCount(2);
  });

  test("F01-E1 one image offers the image tools, then opens the one picked", async ({ page }) => {
    const p = png("f01-pixel.png");
    await page.goto("/");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choose files" }).click();
    await (await chooser).setFiles(p);
    const picker = page.getByRole("dialog", { name: "Open f01-pixel.png with…" });
    await expect(picker.getByRole("button")).toHaveText([/Image Compressor/, /Image Converter/, /Image Resizer/, /Remove Metadata/, /JPG to PDF/, /Crop Image/, /Rotate Image/, /Image to Text/, /Video Editor/, /Remove Watermark/, /Cancel/]);
    await picker.getByRole("button", { name: /Image Compressor/ }).click();
    await expect(page).toHaveURL(/\/tools\/image-compressor\/$/);
    await expect(page.getByRole("button", { name: /^Download/ })).toBeEnabled();
  });

  test("F01-E2 a file no tool opens explains that and stays on home", async ({ page }) => {
    const t = raw("archive.xyz", Buffer.from([0x00, 0x13, 0x37, 0x42]));
    await page.goto("/");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choose files" }).click();
    await (await chooser).setFiles(t);
    // The input's accept list filters it in the picker; a forced pick is refused with a message.
    await expect(page.getByText(/isn't supported here|No tool here opens/).first()).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });

  test("F01-E3 a PDF named with accents, emoji and 80 characters fits its row", async ({ page }) => {
    const long = `Résumé – équipe 🚀 ${"very-long-name-".repeat(4)}final.pdf`;
    // Passed as a buffer: Playwright drops files with emoji in their path.
    const { readFileSync } = await import("node:fs");
    const a = { name: long, mimeType: "application/pdf", buffer: readFileSync(await pdf("long-name.pdf", 1)) };
    const b = await pdf("short.pdf", 1);
    await page.goto("/");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choose files" }).click();
    await (await chooser).setFiles([a, { name: "short.pdf", mimeType: "application/pdf", buffer: readFileSync(b) }]);
    await expect(page.getByTitle(long)).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });

  test("F01-E4 back button after routing returns to a working home page", async ({ page }) => {
    const a = await pdf("f01-back-a.pdf", 1);
    const b = await pdf("f01-back-b.pdf", 1);
    await page.goto("/");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choose files" }).click();
    await (await chooser).setFiles([a, b]);
    await expect(page).toHaveURL(/merge-pdf/);
    await page.goBack();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: "Choose files" })).toBeEnabled();
  });

  test("F01-E5 refreshing the tool after routing shows a clean empty tool", async ({ page }) => {
    const a = await pdf("f01-r-a.pdf", 1);
    const b = await pdf("f01-r-b.pdf", 1);
    await page.goto("/");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choose files" }).click();
    await (await chooser).setFiles([a, b]);
    await expect(page.getByRole("list", { name: "Files to merge" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Try two sample PDFs" })).toBeVisible();
  });
});

test("F01-E6 a real drag and drop: drag-over state, then routing", async ({ page }) => {
  await page.goto("/");
  // Events bubble from any element inside the zone, so target its main button.
  const zone = page.getByRole("button", { name: "Choose files" });
  const dt = await page.evaluateHandle(() => {
    const d = new DataTransfer();
    const json = new File(['{"dropped":true}'], "data.json", { type: "application/json" });
    d.items.add(json);
    return d;
  });
  await zone.dispatchEvent("dragover", { dataTransfer: dt });
  await expect(page.getByText("Drop to open")).toBeVisible();
  await zone.dispatchEvent("drop", { dataTransfer: dt });
  await expect(page).toHaveURL(/json-formatter/);
  await expect(page.getByLabel("Your JSON")).toHaveValue('{"dropped":true}');
});
