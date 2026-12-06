// The owner's admin page: sign-in, Brevo settings, and the anonymous counters.
import { test, expect, expectAccessible } from "./fixtures/test";

const PASSWORD = "e2e-admin-password";

test.describe("ADM admin page", () => {
  test("ADM-H1 sign in, save the contact settings, read the counts", async ({ page, guard }) => {
    guard.allowConsole(/status of 401/); // the wrong password below
    // A visit to count first.
    await page.goto("/tools/word-counter/");
    await page.goto("/admin/");
    await expect(page.getByLabel("Admin password")).toBeVisible();
    await expectAccessible(page);

    await page.getByLabel("Admin password").fill("wrong");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("That password isn't right.")).toBeVisible();

    await page.getByLabel("Admin password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    // Statistics is the first tab, with the visit made above.
    await expect(page.getByRole("tab", { name: "Statistics" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("No database is set")).toBeVisible();
    const views = page.getByRole("table", { name: "Most viewed pages" });
    await expect(views.getByRole("rowheader", { name: "Word Counter" })).toBeVisible();
    await expectAccessible(page);

    // Emails tab. Addresses only: a saved key would switch on the shared server's contact
    // form under the contact tests running alongside. Saving the key is covered in admin.test.ts.
    await page.getByRole("tab", { name: "Emails" }).click();
    await expect(page).toHaveURL(/#emails$/);
    await expect(page.getByRole("heading", { name: "Contact email (Brevo)" })).toBeVisible();
    await page.getByLabel("Send messages to").fill("owner@example.com");
    await page.getByLabel("Sender").fill("Atelino <hello@example.com>");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Settings saved").first()).toBeVisible();
    await expect(page.getByText("No key saved.")).toBeVisible();
    await expectAccessible(page);

    // The open tab survives a reload.
    await page.reload();
    await expect(page.getByRole("tab", { name: "Emails" })).toHaveAttribute("aria-selected", "true");

    // Settings and Security tabs.
    await page.getByRole("tab", { name: "Settings" }).click();
    await expect(page.getByLabel("Count visits and tool uses")).toBeChecked();
    await page.getByRole("tab", { name: "Security" }).click();
    await expect(page.getByText("Five wrong tries lock sign-in")).toBeVisible();
    await expectAccessible(page);

    // Signing out ends the session.
    await page.getByRole("button", { name: "Sign out" }).first().click();
    await expect(page.getByLabel("Admin password")).toBeVisible();
  });

  test("ADM-E1 the admin API refuses requests without a session", async ({ request }) => {
    expect((await request.get("/api/admin/settings")).status()).toBe(401);
    expect((await request.get("/api/admin/stats")).status()).toBe(401);
  });

  test("ADM-E2 the admin page is in French under /fr/ and kept out of search engines", async ({ page }) => {
    await page.goto("/fr/admin/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Administration");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("ADM-E3 a visitor can switch the counting off in Settings", async ({ page }) => {
    await page.goto("/settings/");
    const box = page.getByLabel("Count my visits");
    await expect(box).toBeChecked();
    await box.uncheck();
    const hits: string[] = [];
    page.on("request", (r) => { if (r.url().endsWith("/api/hit/")) hits.push(r.url()); });
    await page.goto("/about/");
    await page.waitForTimeout(500);
    expect(hits).toEqual([]);
  });
});
