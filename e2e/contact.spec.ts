import { test, expect, expectAccessible } from "./fixtures/test";

test.describe("Contact form", () => {
  test("C-E1 empty submit shows errors and focuses the first one", async ({ page }) => {
    await page.goto("/contact/");
    await expectAccessible(page);
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("Enter an email address like name@example.com.")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeFocused();
    await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
    await expectAccessible(page);
  });

  test("C-N1 without email settings the form explains it can't send", async ({ page, guard }) => {
    guard.allowServerError(/\/api\/contact/);
    guard.allowConsole(/503/);
    await page.goto("/contact/");
    await page.getByLabel("Email").fill("me@example.test");
    await page.getByLabel("Message").fill("Please add a CSV splitter.");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("The contact form isn't set up yet.")).toBeVisible();
  });

  test("C-N2 the API rejects bad input and drops bots", async ({ request }) => {
    const bad = await request.post("/api/contact", { data: { email: "nope", message: "" } });
    expect(bad.status()).toBe(400);
    const bot = await request.post("/api/contact", { data: { email: "a@b.co", message: "hello there", hp: "x" } });
    expect(bot.status()).toBe(204);
    const notJson = await request.post("/api/contact", { data: "x=1", headers: { "content-type": "text/plain" } });
    expect(notJson.status()).toBe(400);
  });
});
