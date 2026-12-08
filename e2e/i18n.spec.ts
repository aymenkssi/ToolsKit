// The French site: same tools under /fr/, French copy, a language switch, and
// a first visit from a French browser lands on /fr/.
import { test, expect, expectAccessible } from "./fixtures/test";
import { pdf } from "./fixtures/files";

test.describe("I18N French and English", () => {
  test("I18N-H1 /fr/ is in French and accessible", async ({ page }) => {
    await page.goto("/fr/");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("L'outil qu'il faut. Sans le piège.");
    await expect(page.getByRole("heading", { name: "Parcourir par catégorie" })).toBeVisible();
    await expect(page).toHaveTitle(/Atelino : outils PDF, image et texte gratuits/);
    await expectAccessible(page);
  });

  test("I18N-H2 the switch goes to the same page in the other language and back", async ({ page }) => {
    await page.goto("/tools/merge-pdf/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Merge PDF");
    await page.getByRole("link", { name: /lire en français/ }).click();
    await expect(page).toHaveURL(/\/fr\/tools\/merge-pdf\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Fusionner des PDF");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    // Links inside the French site stay French.
    await page.getByRole("link", { name: "Tous les outils" }).first().click();
    await expect(page).toHaveURL(/\/fr\/all-tools\/$/);
    await page.getByRole("link", { name: /read in English/ }).click();
    await expect(page).toHaveURL(/\/all-tools\/$/);
    expect(new URL(page.url()).pathname).toBe("/all-tools/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("I18N-H3 a French browser lands on /fr/, and the choice sticks", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ locale: "fr-FR", extraHTTPHeaders: { "Accept-Language": "fr-FR,fr;q=0.9" } });
    const page = await ctx.newPage();
    await page.goto(baseURL + "/");
    await expect(page).toHaveURL(/\/fr\/$/);
    await page.waitForSelector("html[data-hydrated]", { state: "attached" });
    await page.getByRole("link", { name: /read in English/ }).click();
    await expect(page).toHaveURL(new RegExp(`^${baseURL}/$`));
    // Coming back to / keeps English now that the reader picked it.
    await page.goto(baseURL + "/");
    await expect(page).toHaveURL(new RegExp(`^${baseURL}/$`));
    await ctx.close();
  });

  test("I18N-H4 a tool works in French, with French messages", async ({ page }) => {
    await page.goto("/fr/tools/split-pdf/");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choisir un fichier" }).click();
    await (await chooser).setFiles(await pdf("i18n-split.pdf", 4));
    await expect(page.getByText("4 pages").first()).toBeVisible();
    await page.getByRole("textbox", { name: "Pages" }).fill("1-9");
    await expect(page.getByText("Ce PDF compte 4 pages. « 1-9 » dépasse la fin.")).toBeVisible();
    await page.getByRole("textbox", { name: "Pages" }).fill("1-2");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Diviser et télécharger" }).click();
    await download;
    await expect(page.getByText(/Terminé : 1 PDF/)).toBeVisible();
    await expectAccessible(page);
  });

  test("I18N-E1 French search finds tools by French words", async ({ page }) => {
    await page.goto("/fr/all-tools/");
    await page.getByRole("searchbox").fill("fusionner");
    await expect(page.getByRole("list", { name: "Outils correspondants" }).getByRole("link").first()).toContainText("Fusionner des PDF");
  });

  test("I18N-E2 /en/ paths redirect to the unprefixed English page", async ({ request }) => {
    const r = await request.get("/en/about/", { maxRedirects: 0 });
    expect(r.status()).toBe(308);
    expect(r.headers()["location"]).toMatch(/\/about\/$/);
  });

  test("I18N-E3 an unknown French path is a French 404", async ({ page, guard }) => {
    guard.allowConsole(/status of 404/);
    const res = await page.goto("/fr/nope/");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Cette page n'existe pas" })).toBeVisible();
  });

  test("I18N-M1 French home on a phone @mobile", async ({ page }) => {
    await page.goto("/fr/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectAccessible(page);
  });
});
