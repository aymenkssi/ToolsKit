import { readFileSync } from "node:fs";
import { test, expect, expectAccessible } from "./fixtures/test";
import { gif, jpegWithExif, raw } from "./fixtures/files";
import type { Page } from "@playwright/test";

const fileIn = (page: Page) => page.locator('input[type="file"]').first();
const ws = (page: Page) => page.getByRole("region", { name: /workspace$/ });

async function download(page: Page, name: RegExp) {
  const btn = page.getByRole("button", { name });
  await expect(btn).toBeEnabled({ timeout: 15_000 });
  const dl = page.waitForEvent("download");
  await btn.click();
  const d = await dl;
  return { name: d.suggestedFilename(), bytes: readFileSync((await d.path())!) };
}

test.describe("Image Converter", () => {
  test("IC-H1 PNG sample to JPEG", async ({ page }) => {
    await page.goto("/tools/image-converter/");
    await expectAccessible(page);
    await page.getByRole("button", { name: "Try a sample image" }).click();
    await expect(page.getByRole("radio", { name: /JPEG/ })).toBeChecked();
    await expectAccessible(page);
    const d = await download(page, /^Download JPEG/);
    expect(d.name).toBe("sample-photo.jpg");
    expect([...d.bytes.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
  });

  test("IC-E1 GIF input converts to PNG and mentions frames", async ({ page }) => {
    await page.goto("/tools/image-converter/");
    await fileIn(page).setInputFiles(gif("dot.gif"));
    await expect(ws(page).getByText(/first frame/)).toBeVisible();
    const d = await download(page, /^Download PNG/);
    expect(d.name).toBe("dot.png");
    expect(d.bytes.subarray(1, 4).toString()).toBe("PNG");
  });

  test("IC-E2 only formats the browser can write are offered", async ({ page }) => {
    await page.goto("/tools/image-converter/");
    await page.getByRole("button", { name: "Try a sample image" }).click();
    const canAvif = await page.evaluate(async () => {
      const c = document.createElement("canvas");
      c.width = c.height = 2;
      return new Promise<boolean>((r) => c.toBlob((b) => r(b?.type === "image/avif"), "image/avif"));
    });
    await expect(page.getByRole("radio", { name: /AVIF/ })).toHaveCount(canAvif ? 1 : 0);
  });

  test("IC-N1 a text file named .png is refused", async ({ page }) => {
    await page.goto("/tools/image-converter/");
    await fileIn(page).setInputFiles(raw("fake.png", "not an image"));
    await expect(page.getByText(/couldn't be opened/)).toBeVisible();
  });
});

test.describe("Image Resizer", () => {
  test("IR-H1 exact width keeps proportions", async ({ page }) => {
    await page.goto("/tools/image-resizer/");
    await page.getByRole("button", { name: "Try a sample image" }).click();
    await expect(page.getByLabel("Width (px)")).toHaveValue("1600");
    await expectAccessible(page);
    await page.getByLabel("Width (px)").fill("800");
    await expect(page.getByLabel("Height (px)")).toHaveValue("500");
    await expect(page.getByText("New · 800 × 500")).toBeVisible();
    const d = await download(page, /^Download PNG/);
    expect(d.name).toBe("sample-photo-800x500.png");
    expect(d.bytes.readUInt32BE(16)).toBe(800);
    expect(d.bytes.readUInt32BE(20)).toBe(500);
  });

  test("IR-E1 unlocked sides, percentage and upscaling warning", async ({ page }) => {
    await page.goto("/tools/image-resizer/");
    await page.getByRole("button", { name: "Try a sample image" }).click();
    await page.getByLabel("Keep proportions").uncheck();
    await page.getByLabel("Height (px)").fill("100");
    await expect(page.getByLabel("Width (px)")).toHaveValue("1600");
    await page.getByRole("radio", { name: /Percentage/ }).check();
    await page.getByRole("radio", { name: "200%" }).check();
    await expect(page.getByText("New · 3200 × 2000")).toBeVisible();
    await expect(page.getByText(/adds no detail/)).toBeVisible();
  });

  test("IR-N1 zero size is not allowed", async ({ page }) => {
    await page.goto("/tools/image-resizer/");
    await page.getByRole("button", { name: "Try a sample image" }).click();
    await page.getByLabel("Width (px)").fill("");
    await expect(page.getByText(/above zero/)).toBeVisible();
    await expect(page.getByRole("button", { name: /^Download/ })).toBeDisabled();
  });
});

test.describe("Remove Metadata", () => {
  test("RM-H1 GPS, camera and comment are found and cut, pixels untouched", async ({ page }) => {
    await page.goto("/tools/remove-metadata/");
    await expectAccessible(page);
    const file = jpegWithExif("holiday.jpg");
    await fileIn(page).setInputFiles(file);
    await expect(page.getByText("GPS location")).toBeVisible();
    await expect(page.getByText("Camera: TestCam")).toBeVisible();
    await expect(ws(page).getByText("Comment", { exact: true })).toBeVisible();
    await expect(page.getByText(/Pixels untouched/)).toBeVisible();
    await expectAccessible(page);
    const d = await download(page, /^Download clean copy/);
    expect(d.name).toBe("holiday-clean.jpg");
    const text = d.bytes.toString("latin1");
    expect(text).not.toContain("Exif");
    expect(text).not.toContain("taken at home");
    expect(text).toContain("ICC_PROFILE");
    // Only the removed segments are gone: the rest is byte-for-byte the same.
    const original = readFileSync(file).toString("latin1");
    expect(original.endsWith(text.slice(text.indexOf("\xff\xdb")))).toBe(true);
  });

  test("RM-E1 a rotated photo is redrawn upright", async ({ page }) => {
    await page.goto("/tools/remove-metadata/");
    await fileIn(page).setInputFiles(jpegWithExif("sideways.jpg", { orientation: 6, gps: false }));
    await expect(page.getByText(/redrawn upright/)).toBeVisible();
    const d = await download(page, /^Download clean copy/);
    expect(d.bytes.toString("latin1")).not.toContain("Exif");
  });

  test("RM-E2 an image with nothing hidden says so", async ({ page }) => {
    await page.goto("/tools/remove-metadata/");
    await page.getByRole("button", { name: "Try a sample image" }).click();
    await expect(page.getByText("No hidden data found")).toBeVisible();
  });
});
