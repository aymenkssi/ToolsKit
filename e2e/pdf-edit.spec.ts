import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { test, expect, expectAccessible } from "./fixtures/test";
import { pdf, png } from "./fixtures/files";

// Lot 2: the PDF editor and the page, conversion and image tools.

const loaded = async (download: import("@playwright/test").Download) => PDFDocument.load(readFileSync((await download.path())!));
/** Width and height from a PNG's header. */
const pngSize = (b: Buffer) => [b.readUInt32BE(16), b.readUInt32BE(20)];

test.describe("PDF Editor", () => {
  test("ED-H1 text, highlight and drawing go on the page, with undo and redo", async ({ page }) => {
    await page.goto("/tools/edit-pdf/");
    await expectAccessible(page);
    await page.getByRole("button", { name: "Try a 2-page sample" }).click();
    const sheet = page.locator("[data-page='0']");
    await expect(sheet).toBeVisible();
    await expect(page.getByRole("img", { name: "Page 1" })).toBeVisible();
    await expectAccessible(page);

    // Text: click, type, click away.
    await page.getByRole("button", { name: "Text", exact: true }).click();
    await sheet.click({ position: { x: 120, y: 300 } });
    await page.keyboard.type("Lu et approuvé");
    await sheet.click({ position: { x: 400, y: 600 } });
    await expect(page.getByRole("button", { name: "Text: Lu et approuvé" })).toBeVisible();

    // Highlight by dragging.
    await page.getByRole("button", { name: "Highlight" }).click();
    const b = (await sheet.boundingBox())!;
    await page.mouse.move(b.x + 100, b.y + 340);
    await page.mouse.down();
    await page.mouse.move(b.x + 300, b.y + 360, { steps: 4 });
    await page.mouse.up();
    await expect(page.getByRole("button", { name: "Highlight", exact: true }).last()).toBeVisible();

    // Drawing, then undo and redo it.
    await page.getByRole("button", { name: "Draw", exact: true }).click();
    await page.mouse.move(b.x + 100, b.y + 420);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(b.x + 100 + i * 15, b.y + 420 + (i % 2) * 20);
    await page.mouse.up();
    await expect(page.getByText("3 changes, not saved yet.")).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByText("2 changes, not saved yet.")).toBeVisible();
    await page.keyboard.press("Control+y");
    await expect(page.getByText("3 changes, not saved yet.")).toBeVisible();

    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save and download" }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toBe("sample-letter-edited.pdf");
    expect((await loaded(d)).getPageCount()).toBe(2);
    await expect(page.getByText(/Done: .* Saved as sample-letter-edited\.pdf/)).toBeVisible();
  });

  test("ED-H2 the PDF's own text can be clicked, retyped and erased", async ({ page }) => {
    await page.goto("/tools/edit-pdf/");
    await page.getByRole("button", { name: "Try a 2-page sample" }).click();
    await expect(page.getByRole("img", { name: "Page 1" })).toBeVisible();
    const line = page.getByRole("button", { name: "Edit the text: Page 1 of 2" });
    await line.click();
    const box = page.getByRole("textbox", { name: "Text on the page" });
    await expect(box).toHaveValue("Page 1 of 2");
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("Page une sur deux");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Text: Page une sur deux" })).toBeVisible();
    // The replaced line can't be picked a second time; the new text is edited instead.
    await expect(line).toHaveCount(0);
    // A single click on the new text opens it again for typing.
    await page.getByRole("button", { name: "Text: Page une sur deux" }).click();
    await expect(box).toHaveValue("Page une sur deux");
    await page.keyboard.press("End");
    await page.keyboard.type(" (bis)");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Text: Page une sur deux (bis)" })).toBeVisible();

    // Emptying a line erases it from the page.
    await page.getByRole("button", { name: "Edit the text: A sample file made in your browser by Atelino." }).first().click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Delete");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Deleted text" })).toBeVisible();
    await expect(page.getByText("2 changes, not saved yet.")).toBeVisible();
    await expectAccessible(page);

    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save and download" }).click();
    expect((await loaded(await dl)).getPageCount()).toBe(2);
  });

  test("ED-E1 keyboard only: add text with Enter, move it with arrows, delete it", async ({ page }) => {
    await page.goto("/tools/edit-pdf/");
    await page.getByRole("button", { name: "Try a 2-page sample" }).click();
    await page.getByRole("button", { name: "Text", exact: true }).click();
    await page.locator("[data-page='1']").focus();
    await page.keyboard.press("Enter");
    await page.keyboard.type("Paraphe");
    await page.keyboard.press("Escape");
    const item = page.getByRole("button", { name: "Text: Paraphe" });
    await item.focus();
    const before = (await item.boundingBox())!;
    await page.keyboard.press("Shift+ArrowRight");
    await expect.poll(async () => (await item.boundingBox())!.x).toBeGreaterThan(before.x);
    await page.keyboard.press("Delete");
    await expect(item).toHaveCount(0);
    await expect(page.getByText("Nothing added yet.")).toBeVisible();
  });

  test("ED-N1 emoji are replaced and the user is told", async ({ page }) => {
    await page.goto("/tools/edit-pdf/");
    await page.getByRole("button", { name: "Try a 2-page sample" }).click();
    await page.getByRole("button", { name: "Text", exact: true }).click();
    await page.locator("[data-page='0']").click({ position: { x: 100, y: 400 } });
    await page.keyboard.type("Merci 🙂");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Save and download" }).click();
    await expect(page.getByText(/1 characters aren't in the PDF's built-in fonts/)).toBeVisible();
  });
});

test.describe("Sign PDF", () => {
  test("SG-H1 a typed signature and the date are placed and saved", async ({ page }) => {
    await page.goto("/tools/sign-pdf/");
    await page.getByRole("button", { name: "Try a 2-page sample" }).click();
    await page.getByRole("button", { name: "Signature" }).click();
    const dialog = page.getByRole("dialog", { name: "Your signature" });
    await expect(dialog).toBeVisible();
    await expectAccessible(page);
    await expect(dialog.getByRole("button", { name: "Add to the page" })).toBeDisabled();
    await dialog.getByRole("tab", { name: "Type" }).click();
    await dialog.getByRole("textbox", { name: "Your name" }).fill("Camille Durand");
    await dialog.getByRole("button", { name: "Add to the page" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Image" }).last()).toBeFocused();
    await page.getByRole("button", { name: "Date", exact: true }).click();
    await expect(page.getByText("2 changes, not saved yet.")).toBeVisible();
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save and download" }).click();
    expect((await dl).suggestedFilename()).toBe("sample-contract-signed.pdf");
  });
});

test.describe("Page tools", () => {
  test("OR-H1 organize: delete, turn and move pages", async ({ page }) => {
    await page.goto("/tools/organize-pdf/");
    await page.getByRole("button", { name: "Try a 6-page sample" }).click();
    await expect(page.getByRole("img", { name: "Page 6" })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Delete page 3" }).click();
    await page.getByRole("button", { name: "Turn page 2 right" }).click();
    await page.getByRole("button", { name: "Move page 6 earlier" }).click();
    await expect(page.getByText("The new PDF will have 5 pages. 1 deleted. 1 turned.")).toBeVisible();
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save and download" }).click();
    const doc = await loaded(await dl);
    expect(doc.getPageCount()).toBe(5);
    expect(doc.getPage(1).getRotation().angle).toBe(90);
  });

  test("DP-H1 delete pages typed as ranges", async ({ page }) => {
    await page.goto("/tools/delete-pdf-pages/");
    await page.getByRole("button", { name: "Try a 6-page sample" }).click();
    await page.getByLabel("Pages to delete").fill("2, 4-5");
    await page.getByRole("button", { name: "Mark them" }).click();
    await expect(page.getByRole("button", { name: "Keep page 4" })).toHaveAttribute("aria-pressed", "true");
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save and download" }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toBe("sample-handbook-trimmed.pdf");
    expect((await loaded(d)).getPageCount()).toBe(3);
  });

  test("DP-N1 deleting every page is refused", async ({ page }) => {
    await page.goto("/tools/delete-pdf-pages/");
    await page.getByRole("button", { name: "Try a 6-page sample" }).click();
    await page.getByLabel("Pages to delete").fill("1-");
    await page.getByRole("button", { name: "Mark them" }).click();
    await expect(page.getByText("Keep at least one page.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save and download" })).toBeDisabled();
  });

  test("RP-H1 rotate every page", async ({ page }) => {
    await page.goto("/tools/rotate-pdf/");
    await page.locator('input[type="file"]').first().setInputFiles(await pdf("turn.pdf", 3));
    await page.getByRole("button", { name: "Turn all right" }).click();
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save and download" }).click();
    const doc = await loaded(await dl);
    expect(doc.getPages().map((p) => p.getRotation().angle)).toEqual([90, 90, 90]);
  });

  test("PN-H1 page numbers and watermark", async ({ page }) => {
    await page.goto("/tools/add-page-numbers/");
    await page.getByRole("button", { name: "Try a 6-page sample" }).click();
    await page.getByLabel("Format").selectOption({ label: "Page 1 of 6" });
    await page.getByLabel("Leave the first page without a number").check();
    await expect(page.getByText("Pages will read Page 1 of 5 to Page 5 of 5.")).toBeVisible();
    await expectAccessible(page);
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Add numbers and download" }).click();
    expect((await loaded(await dl)).getPageCount()).toBe(6);

    await page.goto("/tools/watermark-pdf/");
    await page.getByRole("button", { name: "Try a 3-page sample" }).click();
    await page.getByLabel("Watermark text").fill("");
    await expect(page.getByRole("button", { name: "Add watermark and download" })).toBeDisabled();
    await page.getByLabel("Watermark text").fill("DRAFT");
    await expectAccessible(page);
    const dl2 = page.waitForEvent("download");
    await page.getByRole("button", { name: "Add watermark and download" }).click();
    expect((await dl2).suggestedFilename()).toBe("sample-handbook-watermarked.pdf");
  });
});

test.describe("Conversions", () => {
  test("PJ-H1 PDF pages become images: a zip for several, a file for one", async ({ page }) => {
    await page.goto("/tools/pdf-to-jpg/");
    await page.getByRole("button", { name: "Try a 3-page sample" }).click();
    await expectAccessible(page);
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Convert and download" }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toBe("sample-handbook-images.zip");
    expect(Object.keys(unzipSync(readFileSync((await d.path())!))).sort()).toEqual(["sample-handbook-page-1.jpg", "sample-handbook-page-2.jpg", "sample-handbook-page-3.jpg"]);

    await page.getByText("PNG", { exact: true }).click();
    await page.getByText("Some pages", { exact: true }).click();
    await page.getByLabel("Pages", { exact: true }).fill("2");
    const dl2 = page.waitForEvent("download");
    await page.getByRole("button", { name: "Convert and download" }).click();
    const d2 = await dl2;
    expect(d2.suggestedFilename()).toBe("sample-handbook-page-2.png");
    // The 595 × 842 pt sample page at 150 dpi, rounded up.
    expect(pngSize(readFileSync((await d2.path())!))).toEqual([1240, 1755]);
  });

  test("JP-H1 images become an A4 PDF, one page each", async ({ page }) => {
    await page.goto("/tools/jpg-to-pdf/");
    await expectAccessible(page);
    await page.locator('input[type="file"]').first().setInputFiles([await png("one.png"), await png("two.png")]);
    await expect(page.getByText("2 images, one page each.")).toBeVisible();
    await page.getByRole("button", { name: "Move two.png up" }).click();
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Make the PDF" }).click();
    const doc = await loaded(await dl);
    expect(doc.getPageCount()).toBe(2);
    expect(Math.round(doc.getPage(0).getWidth())).toBe(595);
  });

  test("PT-H1 text comes out of a PDF, page by page", async ({ page }) => {
    await page.goto("/tools/pdf-to-text/");
    await page.getByRole("button", { name: "Try a 3-page sample" }).click();
    const box = page.getByLabel("Text of the PDF");
    await expect(box).toHaveValue(/Page 2 of 3/);
    await page.getByLabel("Mark where each page starts").check();
    await expect(box).toHaveValue(/— Page 3 —/);
    await expect(page.getByText(/words from 3 pages/)).toBeVisible();
    await expectAccessible(page);
  });
});

test.describe("Image tools", () => {
  test("CR-H1 crop to a square", async ({ page }) => {
    await page.goto("/tools/crop-image/");
    await page.getByRole("button", { name: "Try a sample image" }).click();
    await page.getByLabel("Shape").selectOption("1:1");
    await expect(page.getByText("The new image will be 1000 × 1000 pixels, from 1600 × 1000.")).toBeVisible();
    await expectAccessible(page);
    // The keyboard moves the frame.
    await page.getByRole("group", { name: /Crop area/ }).focus();
    await page.keyboard.press("Shift+ArrowLeft");
    await expect(page.getByLabel("Left (px)")).toHaveValue("290");
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: /Crop and download/ }).click();
    expect(pngSize(readFileSync((await (await dl).path())!))).toEqual([1000, 1000]);
  });

  test("RI-H1 a quarter turn swaps width and height", async ({ page }) => {
    await page.goto("/tools/rotate-image/");
    await page.getByRole("button", { name: "Try a sample image" }).click();
    await expect(page.getByRole("button", { name: /^Download/ })).toBeDisabled();
    await page.getByRole("button", { name: "Turn right" }).click();
    await expect(page.getByText("1000 × 1600 px")).toBeVisible();
    await expectAccessible(page);
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: /^Download/ }).click();
    expect(pngSize(readFileSync((await (await dl).path())!))).toEqual([1000, 1600]);
  });
});

test.describe("French", () => {
  test("FR-ED the editor speaks French", async ({ page }) => {
    await page.goto("/fr/tools/edit-pdf/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Éditeur PDF");
    await page.getByRole("button", { name: "Essayer un exemple de 2 pages" }).click();
    await expect(page.getByRole("toolbar", { name: "Outils d'édition" })).toBeVisible();
    await expect(page.getByText("Rien d'ajouté pour l'instant.")).toBeVisible();
    await expectAccessible(page);
  });
});
