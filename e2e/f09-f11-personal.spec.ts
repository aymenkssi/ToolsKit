import { test, expect, expectAccessible } from "./fixtures/test";

test.describe("F09 saved tools", () => {
  test("F09-H1 save a tool, find it under Saved, unsave it", async ({ page }) => {
    await page.goto("/favorites/");
    await expect(page.getByText("No saved tools yet")).toBeVisible();
    await expectAccessible(page);
    await page.goto("/tools/json-formatter/");
    const save = page.getByRole("button", { name: "Save", exact: true });
    await save.click();
    await expect(page.getByRole("button", { name: "Saved" })).toHaveAttribute("aria-pressed", "true");
    await page.goto("/favorites/");
    await expect(page.getByRole("main").getByRole("link", { name: "JSON Formatter" })).toBeVisible();
    await expectAccessible(page);
    await page.goto("/tools/json-formatter/");
    await page.getByRole("button", { name: "Saved" }).click();
    await page.goto("/favorites/");
    await expect(page.getByText("No saved tools yet")).toBeVisible();
  });

  test("F09-E1 two tabs stay in sync", async ({ context }) => {
    const a = await context.newPage();
    const b = await context.newPage();
    await b.goto("/favorites/");
    await expect(b.getByText("No saved tools yet")).toBeVisible();
    await a.goto("/tools/merge-pdf/");
    await a.getByRole("button", { name: "Save", exact: true }).click();
    await expect(b.getByRole("main").getByRole("link", { name: "Merge PDF" })).toBeVisible();
  });

  test("F09-E2 garbage in storage doesn't break the page", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => localStorage.setItem("tk:favorites", "{not json"));
    await page.goto("/favorites/");
    await expect(page.getByText("No saved tools yet")).toBeVisible();
    await page.evaluate(() => localStorage.setItem("tk:favorites", JSON.stringify([{ slug: "deleted-tool" }, { slug: "merge-pdf" }])));
    await page.reload();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);
  });
});

test.describe("F10 recent tools", () => {
  test("F10-H1 newest first, and the list can be cleared", async ({ page }) => {
    await page.goto("/recent/");
    await expect(page.getByText("Tools you open will show up here")).toBeVisible();
    // Wait for each tool to finish loading (the workbench appears after hydration).
    await page.goto("/tools/merge-pdf/");
    await expect(page.getByRole("button", { name: "Try two sample PDFs" })).toBeVisible();
    await page.goto("/tools/json-formatter/");
    await expect(page.getByLabel("Your JSON")).toBeVisible();
    await page.goto("/recent/");
    const items = page.getByRole("main").getByRole("listitem");
    await expect(items).toHaveCount(2);
    await expect(items.first()).toContainText("JSON Formatter");
    await expectAccessible(page);
    await page.getByRole("button", { name: "Clear this list" }).click();
    await expect(page.getByText("Tools you open will show up here")).toBeVisible();
  });
});

test.describe("F11 settings", () => {
  test("F11-H1 theme choice survives a reload", async ({ page }) => {
    await page.goto("/settings/");
    await expectAccessible(page);
    await page.getByRole("combobox", { name: "Theme" }).selectOption("dark");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("combobox", { name: "Theme" })).toHaveValue("dark");
    await expectAccessible(page);
  });

  test("F11-E1 clear data asks first; Cancel keeps everything", async ({ page }) => {
    await page.goto("/tools/merge-pdf/");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.goto("/settings/");
    await expect(page.getByText("1 saved, 1 recent.", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Clear data" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
    await expectAccessible(page);
    await page.keyboard.press("Enter");
    await expect(page.getByText("1 saved, 1 recent.", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Clear data" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Clear data" }).click();
    await expect(page.getByText("0 saved, 0 recent.", { exact: false })).toBeVisible();
  });
});
