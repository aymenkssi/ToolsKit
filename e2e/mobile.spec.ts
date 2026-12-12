import { test, expect, expectAccessible } from "./fixtures/test";

const PAGES = ["/", "/all-tools/", "/pdf/", "/tools/merge-pdf/", "/tools/image-compressor/", "/tools/json-formatter/", "/favorites/", "/recent/", "/settings/", "/contact/", "/about/", "/privacy/", "/terms/", "/support/", "/offline/",
  ...["compress-pdf", "split-pdf", "image-converter", "image-resizer", "remove-metadata", "csv-json", "jwt-decoder", "regex-tester", "word-counter", "password-generator", "qr-code", "base64", "url-encoder", "uuid-generator", "hash-generator", "timestamp-converter", "json-yaml", "html-entities", "number-base-converter", "case-converter", "slug-generator", "line-tools", "text-diff", "lorem-ipsum", "color-converter", "edit-pdf", "sign-pdf", "organize-pdf", "rotate-pdf", "delete-pdf-pages", "pdf-to-jpg", "jpg-to-pdf", "add-page-numbers", "watermark-pdf", "pdf-to-text", "crop-image", "rotate-image", "protect-pdf", "unlock-pdf", "ocr-pdf", "image-to-text", "word-to-pdf", "excel-to-pdf", "compress-video", "trim-video", "video-to-gif", "video-to-mp3", "audio-converter", "video-editor", "remove-watermark", "remove-video-watermark"].map((s) => `/tools/${s}/`)];

test.describe("@mobile phone width", () => {
  for (const path of PAGES) {
    test(`M-${path} has no sideways scroll and passes axe @mobile`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      // Check the loaded tool, not its loading placeholder.
      await expect(page.getByText("Loading the tool on your device…")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await expectAccessible(page);
    });
  }

  test("M-menu opens, navigates and closes @mobile", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Menu" }).click();
    const drawer = page.getByRole("dialog", { name: "Menu" });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("link", { name: /Images/ }).click();
    await expect(page).toHaveURL(/\/images\/$/);
    await expect(drawer).toBeHidden();
  });
});

test.describe("dark theme", () => {
  for (const path of ["/", "/tools/merge-pdf/", "/tools/json-formatter/", "/settings/", "/tools/regex-tester/", "/tools/qr-code/", "/tools/csv-json/", "/tools/text-diff/", "/tools/color-converter/", "/tools/hash-generator/", "/tools/edit-pdf/", "/tools/crop-image/"]) {
    test(`D-${path} passes axe in dark mode`, async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem("tk:prefs", JSON.stringify({ theme: "dark" })));
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await expectAccessible(page);
    });
  }
});
