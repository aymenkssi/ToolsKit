import { test, expect } from "./fixtures/test";

test.describe("F02 paste text on the home page", () => {
  test("F02-H1 pasted JSON opens the formatter with that JSON", async ({ page, context, baseURL }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
    await page.goto("/");
    await page.evaluate(() => navigator.clipboard.writeText('{"café":"☕","n":1}'));
    await page.getByRole("button", { name: "Paste" }).click();
    await expect(page).toHaveURL(/json-formatter/);
    await expect(page.getByLabel("Your JSON")).toHaveValue('{"café":"☕","n":1}');
    await expect(page.getByLabel("Result")).toHaveValue('{\n  "café": "☕",\n  "n": 1\n}');
  });

  test("F02-E1 clipboard blocked: a paste box appears and still routes", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", { value: { readText: () => Promise.reject(new Error("denied")) } });
    });
    await page.getByRole("button", { name: "Paste" }).click();
    const box = page.getByLabel("Paste here");
    await expect(box).toBeFocused();
    await box.evaluate((el) => {
      const dt = new DataTransfer();
      dt.setData("text", '{"a":true}');
      el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    });
    await expect(page).toHaveURL(/json-formatter/);
    await expect(page.getByLabel("Your JSON")).toHaveValue('{"a":true}');
  });

  test("F02-E2 plain text that matches no tool says so", async ({ page, context, baseURL }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
    await page.goto("/");
    await page.evaluate(() => navigator.clipboard.writeText("hello there"));
    await page.getByRole("button", { name: "Paste" }).click();
    await expect(page.getByRole("status").filter({ hasText: "doesn't match a tool" })).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });

  test("F02-E3 empty clipboard shows a hint", async ({ page, context, baseURL }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
    await page.goto("/");
    await page.evaluate(() => navigator.clipboard.writeText("   "));
    await page.getByRole("button", { name: "Paste" }).click();
    await expect(page.getByText("Your clipboard is empty")).toBeVisible();
  });
});
