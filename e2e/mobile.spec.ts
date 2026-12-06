import { test, expect, expectAccessible } from "./fixtures/test";

const PAGES = ["/", "/all-tools/", "/pdf/", "/tools/merge-pdf/", "/tools/image-compressor/", "/tools/json-formatter/", "/favorites/", "/recent/", "/settings/", "/contact/", "/about/", "/privacy/", "/terms/"];

test.describe("@mobile phone width", () => {
  for (const path of PAGES) {
    test(`M-${path} has no sideways scroll and passes axe @mobile`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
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
  for (const path of ["/", "/tools/merge-pdf/", "/tools/json-formatter/", "/settings/"]) {
    test(`D-${path} passes axe in dark mode`, async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem("tk:prefs", JSON.stringify({ theme: "dark" })));
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await expectAccessible(page);
    });
  }
});
