import { test, expect, expectAccessible } from "./fixtures/test";
import { raw } from "./fixtures/files";
import type { Page } from "@playwright/test";

async function loadSample(page: Page) {
  await page.goto("/tools/image-compressor/");
  await expectAccessible(page);
  await page.getByRole("button", { name: "Try a sample photo" }).click();
  await expect(page.getByRole("button", { name: /^Download \d/ })).toBeEnabled({ timeout: 15_000 });
}

test.describe("F06 compress an image", () => {
  test("F06-H1 sample photo gets smaller and downloads", async ({ page }) => {
    await loadSample(page);
    await expectAccessible(page);
    await expect(page.getByText(/−\d+%/)).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: /^Download \d/ }).click();
    const d = await download;
    expect(d.suggestedFilename()).toBe("sample-photo-small.webp");
  });

  test("F06-E1 max width resizes the output", async ({ page }) => {
    await loadSample(page);
    await page.getByLabel("Maximum width").fill("400");
    await expect(page.getByText(/400 × 250/)).toBeVisible();
    await page.getByLabel("Maximum width").fill("abc");
    await expect(page.getByLabel("Maximum width")).toHaveValue("");
  });

  test("F06-E2 PNG output that grows is called out", async ({ page }) => {
    await loadSample(page);
    await page.getByLabel("Save as").selectOption("image/png");
    await expect(page.getByLabel("Quality")).toBeDisabled();
    await expect(page.getByText(/not smaller than the original|−\d+%/)).toBeVisible();
  });

  test("F06-E3 quality slider changes the size", async ({ page }) => {
    await loadSample(page);
    const btn = page.getByRole("button", { name: /^Download \d/ });
    const before = await btn.innerText();
    await page.getByLabel("Quality").fill("20");
    await expect(btn).not.toHaveText(before);
  });

  test("F06-N1 a file that isn't really an image shows an error", async ({ page }) => {
    await page.goto("/tools/image-compressor/");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choose file" }).click();
    await (await chooser).setFiles(raw("fake.jpg", "definitely not a jpeg"));
    await expect(page.getByText(/couldn't be opened/)).toBeVisible();
    await expect(page.getByRole("button", { name: /^Download/ })).toBeDisabled();
  });

  test("F06-N2 an image over 50 MB is refused before decoding", async ({ page }) => {
    await page.goto("/tools/image-compressor/");
    const big = Buffer.alloc(51 * 1024 * 1024);
    big.set([0xff, 0xd8, 0xff, 0xe0]);
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choose file" }).click();
    await (await chooser).setFiles(raw("huge.jpg", big));
    await expect(page.getByText(/The limit is 50\.0 MB/)).toBeVisible();
  });
});

test("F06-E4 keeps working offline once the page has loaded", async ({ page, context }) => {
  await loadSample(page);
  await context.setOffline(true);
  const btn = page.getByRole("button", { name: /^Download \d/ });
  const before = await btn.innerText();
  await page.getByLabel("Quality").fill("30");
  await expect(btn).not.toHaveText(before);
  await expect(page.getByText(/couldn't|stopped/)).toHaveCount(0);
});
