import { test, expect, expectAccessible } from "./fixtures/test";

// The only spec with the service worker switched on.
test.use({ serviceWorkers: "allow" });

// Offline, the browser logs a failed request for each link it tries to prefetch.
// That is the network, not the app, so those lines are allowed here.
const OFFLINE_NOISE = /ERR_INTERNET_DISCONNECTED/;

async function installed(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // A controlled reload makes sure the worker is handling this page's requests.
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

test.describe("F12 offline and install", () => {
  test("F12-H1 a tool never opened before works offline after the first visit", async ({ page, context, guard }) => {
    guard.allowConsole(OFFLINE_NOISE);
    await installed(page);
    await context.setOffline(true);
    await page.goto("/tools/split-pdf/");
    await expect(page.getByRole("heading", { name: "Split PDF", level: 1 })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Offline" })).toBeVisible();
    await page.getByRole("button", { name: "Try a 6-page sample" }).click();
    await page.getByRole("radio", { name: /Every page/ }).check();
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Split and download" }).click();
    expect((await dl).suggestedFilename()).toBe("sample-handbook-split.zip");
  });

  test("F12-H2 pages and the PDF rasteriser load offline", async ({ page, context, guard }) => {
    guard.allowConsole(OFFLINE_NOISE);
    await installed(page);
    await context.setOffline(true);
    for (const path of ["/all-tools/", "/images/", "/tools/qr-code/"]) {
      const res = await page.goto(path);
      expect(res?.ok(), path).toBe(true);
    }
    await expect(page.getByRole("img", { name: /QR code for/ })).toBeVisible();
  });

  test("F12-E1 a page that was never saved shows the offline page", async ({ page, context, guard }) => {
    guard.allowConsole(OFFLINE_NOISE);
    await installed(page);
    await context.setOffline(true);
    await page.goto("/tools/merge-pdf/?utm=x");
    await expect(page.getByRole("heading", { level: 1, name: "Merge PDF" })).toBeVisible();
    await page.goto("/design-system/");
    await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe("/offline/");
    await expectAccessible(page);
  });

  test("F12-H3 manifest and settings", async ({ page, request }) => {
    const m = await (await request.get("/manifest.webmanifest")).json();
    expect(m).toMatchObject({ name: "Atelino", display: "standalone", start_url: "/" });
    expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    for (const i of m.icons) expect((await request.get(i.src)).ok()).toBe(true);
    await installed(page);
    await page.goto("/settings/");
    await expect(page.getByText("Every tool is saved on this device")).toBeVisible();
    await expectAccessible(page);
  });
});
