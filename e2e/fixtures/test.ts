// Shared fixture: every test fails on a console error, a 5xx response, or any
// request to another host (the zero-upload promise), unless it opts out. The ad
// script is answered here with an empty script, so no ad loads during tests.
import { test as base, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const AD_SCRIPT = /^https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js/;

type Guard = { allowConsole: (re: RegExp) => void; allowServerError: (re: RegExp) => void; external: string[] };

export const test = base.extend<{ guard: Guard }>({
  guard: [
    async ({ page, baseURL }, use) => {
      const allowed: RegExp[] = [];
      const allowedServer: RegExp[] = [];
      const consoleErrors: string[] = [];
      const serverErrors: string[] = [];
      const external: string[] = [];
      page.on("console", (m) => {
        if (m.type() === "error" && !allowed.some((re) => re.test(m.text()))) consoleErrors.push(m.text());
      });
      page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${e.message}`));
      page.on("response", (r) => {
        if (r.status() >= 500 && !allowedServer.some((re) => re.test(r.url()))) serverErrors.push(`${r.status()} ${r.url()}`);
      });
      await page.route(AD_SCRIPT, (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
      page.on("request", (r) => {
        const u = r.url();
        if (AD_SCRIPT.test(u)) return;
        if (!u.startsWith(baseURL!) && !u.startsWith("blob:") && !u.startsWith("data:")) external.push(u);
      });
      // Wait for React to take over after every full page load, so keys and
      // drags in the test aren't sent to a page that isn't listening yet.
      const goto = page.goto.bind(page);
      page.goto = async (url, options) => {
        const res = await goto(url, options);
        await page.waitForSelector("html[data-hydrated]", { state: "attached", timeout: 10_000 }).catch(() => {});
        return res;
      };
      await use({ allowConsole: (re) => allowed.push(re), allowServerError: (re) => allowedServer.push(re), external });
      expect(consoleErrors, "console errors").toEqual([]);
      expect(serverErrors, "5xx responses").toEqual([]);
      expect(external, "requests to other hosts").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function expectAccessible(page: Page) {
  const r = await new AxeBuilder({ page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"] }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const summary = r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s) e.g. ${v.nodes[0]?.target.join(" ")}`);
  expect(summary, "axe violations").toEqual([]);
}
