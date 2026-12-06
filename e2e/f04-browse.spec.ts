import { test, expect, expectAccessible } from "./fixtures/test";

test.describe("F04 browse to a tool", () => {
  test("F04-H1 home, category card, hub, tool", async ({ page }) => {
    await page.goto("/");
    await expectAccessible(page);
    await page.getByRole("link", { name: "PDF tools" }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "PDF tools" })).toBeVisible();
    await expectAccessible(page);
    // Merge PDF is in the "popular" row and in the full list: either link will do.
    await page.getByRole("main").getByRole("link", { name: "Merge PDF" }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "Merge PDF" })).toBeVisible();
    // The sidebar shows where we are.
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /PDF/ })).toHaveAttribute("aria-current", "page");
  });

  test("F04-E1 all-tools filter narrows the list and shows an empty state", async ({ page }) => {
    await page.goto("/all-tools/");
    await expectAccessible(page);
    const filter = page.getByLabel("Filter tools");
    await filter.fill("exif");
    const matches = page.getByRole("list", { name: "Matching tools" }).getByRole("listitem");
    await expect(matches.first()).toContainText("Remove Metadata");
    await expect(matches.filter({ hasText: "Merge PDF" })).toHaveCount(0);
    await filter.fill("qwertyzz");
    await expect(page.getByText(/Nothing matches/)).toBeVisible();
  });

  test("F04-N1 unknown pages answer 404", async ({ page, guard }) => {
    guard.allowConsole(/404/);
    for (const path of ["/nope/", "/tools/nope/", "/social/"]) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(404);
      await expect(page.getByRole("heading", { level: 1, name: "This page doesn't exist" })).toBeVisible();
    }
    await expectAccessible(page);
  });
});

test("F04-N2 unknown pages stay 404 after other pages have loaded", async ({ page, guard }) => {
  guard.allowConsole(/404/);
  // Visiting real pages first warms prefetch and caches; status must not change.
  await page.goto("/pdf/");
  await page.goto("/tools/merge-pdf/");
  await page.waitForTimeout(1000);
  for (const path of ["/xyz/", "/tools/abc/", "/social/", "/pdf/extra/", "/tools/merge-pdf/extra/"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(404);
  }
  for (const path of ["/", "/pdf/", "/tools/merge-pdf/", "/all-tools/", "/about/"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
  }
});
