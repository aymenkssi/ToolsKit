import { test, expect, expectAccessible } from "./fixtures/test";

test.describe("F03 find a tool by search", () => {
  test("F03-H1 Ctrl+K, type a synonym, Enter opens the tool", async ({ page }) => {
    await page.goto("/all-tools/");
    await page.keyboard.press("Control+k");
    const box = page.getByRole("combobox", { name: "Search tools" });
    await expect(box).toBeFocused();
    await box.fill("combine");
    await expect(page.getByRole("option").first()).toContainText("Merge PDF");
    await expectAccessible(page);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/merge-pdf/);
  });

  test("F03-E1 a typo still finds the tool", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox", { name: "Search tools" }).fill("jsno");
    await expect(page.getByRole("option").first()).toContainText("JSON Formatter");
  });

  test("F03-E2 no results offers a tool request", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox", { name: "Search tools" }).fill("spaceship");
    await expect(page.getByRole("link", { name: "Ask for it" })).toBeVisible();
  });

  test("F03-E3 Esc closes and focus returns to the trigger", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByRole("banner").getByRole("button", { name: "Search" });
    await trigger.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("F03-E4 slash opens search, but not while typing in a field", async ({ page }) => {
    await page.goto("/tools/json-formatter/");
    await page.getByLabel("Your JSON").click();
    await page.keyboard.press("/");
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.getByRole("heading", { level: 1 }).click();
    await page.keyboard.press("/");
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("F03-E5 arrow keys move the highlighted result", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("option")).not.toHaveCount(0);
    await page.keyboard.press("ArrowDown");
    const second = page.getByRole("option").nth(1);
    await expect(second).toHaveAttribute("aria-selected", "true");
    const name = (await second.innerText()).split("\n")[0];
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(name);
  });
});
