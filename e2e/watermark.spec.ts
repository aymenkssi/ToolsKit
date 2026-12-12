import { readFileSync } from "node:fs";
import { test, expect, expectAccessible } from "./fixtures/test";

const bytesOf = async (d: import("@playwright/test").Download) => readFileSync((await d.path())!);

/** Mean brightness of a part of the photo canvas, in photo pixels. */
const brightness = (page: import("@playwright/test").Page, x: number, y: number, w: number, h: number) =>
  page.getByRole("img", { name: /^Your photo/ }).evaluate((c: HTMLCanvasElement, [x, y, w, h]) => {
    const d = c.getContext("2d")!.getImageData(x, y, w, h).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 3;
    return s / (d.length / 4);
  }, [x, y, w, h]);

test.describe("Remove watermark", () => {
  test("RW-H1 paint over the sample's mark, remove it, undo, redo and download", async ({ page }) => {
    await page.goto("/tools/remove-watermark/");
    await page.getByRole("button", { name: "Try a sample photo" }).click();
    const photo = page.getByRole("img", { name: "Your photo, 1200 × 800 pixels" });
    await expect(photo).toBeVisible();
    await expect.poll(() => brightness(page, 70, 690, 300, 50)).toBeGreaterThan(110);
    const before = await brightness(page, 70, 690, 300, 50);

    // Paint along the "© SAMPLE" text, in the bottom left corner.
    await photo.evaluate((e) => e.scrollIntoView({ block: "center" }));
    const box = (await photo.boundingBox())!;
    const at = (x: number, y: number) => [box.x + (x / 1200) * box.width, box.y + (y / 800) * box.height] as const;
    await page.getByRole("slider", { name: "Brush size" }).fill("60");
    for (const y of [700, 725]) {
      await page.mouse.move(...at(50, y));
      await page.mouse.down();
      await page.mouse.move(...at(200, y), { steps: 5 });
      await page.mouse.move(...at(390, y), { steps: 5 });
      await page.mouse.up();
    }
    await page.getByRole("button", { name: "Remove the marked area" }).click();
    await expect(page.getByText("Areas removed: 1. Mark more, or download the photo.")).toBeVisible({ timeout: 30_000 });
    const after = await brightness(page, 70, 690, 300, 50);
    expect(after).toBeLessThan(before - 25);

    await page.getByRole("button", { name: "Undo" }).click();
    expect(await brightness(page, 70, 690, 300, 50)).toBeCloseTo(before, 0);
    await page.getByRole("button", { name: "Redo" }).click();
    expect(await brightness(page, 70, 690, 300, 50)).toBeCloseTo(after, 0);
    await expectAccessible(page);

    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download the photo" }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toBe("sample-watermark-clean.jpg");
    expect([...(await bytesOf(d)).subarray(0, 2)]).toEqual([0xff, 0xd8]);
  });

  test("RW-E1 boxes work from the keyboard", async ({ page }) => {
    await page.goto("/tools/remove-watermark/");
    await page.getByRole("button", { name: "Try a sample photo" }).click();
    await page.getByRole("radio", { name: "Boxes" }).click();
    await page.getByRole("button", { name: "Add a box" }).click();
    const area = page.getByRole("button", { name: /^Area 1: 30 % × 16 %/ });
    await area.focus();
    await page.keyboard.press("Shift+ArrowRight");
    await expect(page.getByRole("button", { name: /^Area 1: 31 % × 16 %/ })).toBeVisible();
    await page.keyboard.press("Delete");
    await expect(page.getByRole("button", { name: /^Area 1/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Remove the marked area" })).toBeDisabled();
  });
});

test.describe("Remove video watermark", () => {
  test("RV-H1 box over the sample's caption, blur it and save an MP4", async ({ page }) => {
    await page.goto("/tools/remove-video-watermark/");
    await page.getByRole("button", { name: "Try a 4-second sample video" }).click();
    await expect(page.getByText("Draw at least one box over the watermark.")).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "Add a box" }).click();
    await expect(page.getByRole("button", { name: /^Area 1:/ })).toBeVisible();
    await page.getByText("Blur", { exact: true }).click();
    await expectAccessible(page);
    const dl = page.waitForEvent("download", { timeout: 90_000 });
    await page.getByRole("button", { name: "Remove and download the MP4" }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toBe("sample-video-clean.mp4");
    expect((await bytesOf(d)).subarray(4, 8).toString("latin1")).toBe("ftyp");
  });
});
