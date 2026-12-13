import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { test, expect, expectAccessible } from "./fixtures/test";
import { docx, xlsx } from "./fixtures/files";

// Lot 3: passwords, OCR, audio and video, Word and Excel.

const bytesOf = async (d: import("@playwright/test").Download) => readFileSync((await d.path())!);

test.describe("PDF passwords", () => {
  test("PP-H1 protect a PDF: it then needs the password", async ({ page }) => {
    await page.goto("/tools/protect-pdf/");
    await page.getByRole("button", { name: "Try a 2-page sample" }).click();
    await page.getByRole("button", { name: "Protect and download" }).click();
    await expect(page.getByText("Use at least 4 characters. A longer password is much harder to guess.")).toBeVisible();
    await page.getByLabel("Password to open the file").fill("s3cret-pass");
    await page.getByLabel("Type it again").fill("s3cret-pas");
    await page.getByRole("button", { name: "Protect and download" }).click();
    await expect(page.getByText("The two passwords don't match.")).toBeVisible();
    await page.getByLabel("Type it again").fill("s3cret-pass");
    await expectAccessible(page);
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Protect and download" }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toBe("sample-contract-protected.pdf");
    const bytes = await bytesOf(d);
    await expect(PDFDocument.load(bytes)).rejects.toThrow(/encrypt/i);
    expect((await PDFDocument.load(bytes, { ignoreEncryption: true })).isEncrypted).toBe(true);
    await expect(page.getByText(/Done: .* Saved as sample-contract-protected\.pdf/)).toBeVisible();
  });

  test("UP-H1 unlock a PDF: a wrong password is refused, the right one works", async ({ page }) => {
    await page.goto("/tools/unlock-pdf/");
    await page.getByRole("button", { name: /Try a locked sample/ }).click();
    const field = page.getByLabel("Password of the PDF");
    await expect(field).toBeVisible();
    await field.fill("wrong");
    await page.getByRole("button", { name: "Unlock and download" }).click();
    await expect(page.getByText("That password isn't right.")).toBeVisible();
    await expectAccessible(page);
    await field.fill("atelino");
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Unlock and download" }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toBe("locked-sample-unlocked.pdf");
    expect((await PDFDocument.load(await bytesOf(d))).getPageCount()).toBe(2);
    await expect(page.getByText("The copy opens without a password.")).toBeVisible();
  });
});

test.describe("OCR", () => {
  test.setTimeout(120_000);

  test("IT-H1 the text of a sample scan is read", async ({ page }) => {
    await page.goto("/tools/image-to-text/");
    await page.getByRole("button", { name: "Try a sample scan" }).click();
    await page.getByLabel("Language of the text").selectOption("eng");
    await page.getByRole("button", { name: "Read the text" }).click();
    const text = page.getByLabel("Text found");
    await expect(text).toHaveValue(/Order 2047/, { timeout: 90_000 });
    await expect(text).toHaveValue(/printer cartridge/);
    await expect(page.getByText(/words read\./)).toBeVisible();
    await expectAccessible(page);
  });

  test("OP-H1 a scanned PDF becomes searchable", async ({ page }) => {
    await page.goto("/tools/ocr-pdf/");
    await page.getByRole("button", { name: "Try a 2-page scanned sample" }).click();
    await page.getByLabel("Language of the text").selectOption("eng");
    const dl = page.waitForEvent("download", { timeout: 110_000 });
    await page.getByRole("button", { name: "Make it searchable" }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toBe("sample-scan-searchable.pdf");
    const text = execFileSync("pdftotext", [(await d.path())!, "-"]).toString();
    expect(text).toMatch(/new office opens/i);
    expect(text).toMatch(/Moving company/i);
    await expect(page.getByText("2 pages read.", { exact: false })).toBeVisible();
  });
});

test.describe("Audio and video", () => {
  test.setTimeout(90_000);

  test("CV-H1 compress the sample video to an MP4", async ({ page }) => {
    await page.goto("/tools/compress-video/");
    await page.getByRole("button", { name: "Try a 4-second sample video" }).click();
    await expect(page.getByText("sample-video.mp4")).toBeVisible({ timeout: 30_000 });
    await page.getByText("Small", { exact: true }).click();
    await expectAccessible(page);
    const dl = page.waitForEvent("download", { timeout: 60_000 });
    await page.getByRole("button", { name: "Compress" }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toBe("sample-video-compressed.mp4");
    const b = await bytesOf(d);
    expect(b.subarray(4, 8).toString("latin1")).toBe("ftyp");
    await expect(page.getByRole("region", { name: /Compressed video/ }).or(page.getByLabel("Compressed video"))).toBeVisible();
  });

  test("TV-H1 trim the sample video to one second", async ({ page }) => {
    await page.goto("/tools/trim-video/");
    await page.getByRole("button", { name: "Try a 4-second sample video" }).click();
    await page.getByLabel("Start").fill("1");
    await page.getByLabel("End").fill("2");
    await expect(page.getByText("The clip lasts 0:01.0.")).toBeVisible();
    const dl = page.waitForEvent("download", { timeout: 60_000 });
    await page.getByRole("button", { name: "Trim", exact: true }).click();
    expect((await dl).suggestedFilename()).toBe("sample-video-trimmed.mp4");
  });

  test("VG-H1 make a GIF from the sample", async ({ page }) => {
    await page.goto("/tools/video-to-gif/");
    await page.getByRole("button", { name: "Try a 4-second sample video" }).click();
    await page.getByLabel("Width").selectOption("240");
    await page.getByLabel("Length").selectOption("1");
    await page.getByRole("button", { name: "Make GIF" }).click();
    await expect(page.getByRole("img", { name: "The GIF" })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(/GIF of 10 frames/)).toBeVisible();
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download the GIF" }).click();
    expect((await bytesOf(await dl)).subarray(0, 6).toString("latin1")).toBe("GIF89a");
  });

  test("VM-H1 extract the sound as MP3", async ({ page }) => {
    await page.goto("/tools/video-to-mp3/");
    await page.getByRole("button", { name: "Try a 4-second sample video" }).click();
    const dl = page.waitForEvent("download", { timeout: 60_000 });
    await page.getByRole("button", { name: "Extract the MP3" }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toBe("sample-video.mp3");
    const b = await bytesOf(d);
    // An ID3 tag or an MPEG frame sync at the start.
    expect(b.subarray(0, 3).toString("latin1") === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)).toBe(true);
  });

  test("AC-H1 convert audio to WAV", async ({ page }) => {
    await page.goto("/tools/audio-converter/");
    await page.getByRole("button", { name: "Try a 4-second sample" }).click();
    await page.getByText("WAV", { exact: true }).click();
    const dl = page.waitForEvent("download", { timeout: 60_000 });
    await page.getByRole("button", { name: "Convert" }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toBe("sample-video.wav");
    expect((await bytesOf(d)).subarray(0, 4).toString("latin1")).toBe("RIFF");
  });
});

test.describe("Video editor", () => {
  test("VE-H1 sample clips, add text, cut, undo and export an MP4", async ({ page }) => {
    await page.goto("/tools/video-editor/");
    await page.getByRole("button", { name: "Try with two sample clips" }).click();
    await expect(page.getByRole("button", { name: /^Clip 2:/ })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("0:00.0 / 0:07.0")).toBeVisible();

    await page.getByRole("button", { name: "Add text" }).click();
    await page.getByLabel("Text to show").fill("Hello");
    await expect(page.getByRole("button", { name: "Text: Hello" })).toBeVisible();

    await page.getByLabel("Playhead").fill("2");
    await page.getByRole("toolbar").getByRole("button", { name: "Cut at playhead" }).click();
    await expect(page.getByRole("button", { name: /^Clip 3:/ })).toBeVisible();
    await page.keyboard.press("Control+z");
    await expect(page.getByRole("button", { name: /^Clip 3:/ })).toHaveCount(0);
    await page.keyboard.press("Control+y");
    await expect(page.getByRole("button", { name: /^Clip 3:/ })).toBeVisible();

    await page.getByRole("button", { name: /^Clip 1:/ }).click();
    await expect(page.getByRole("heading", { name: "Clip 1 of 3" })).toBeVisible();
    await page.getByRole("button", { name: "Back to the video settings" }).click();
    await page.getByLabel("Frame shape").selectOption("9:16");
    await expect(page.getByText(/720 × 1280, 0:07\.0/)).toBeVisible();
    await expectAccessible(page);

    const dl = page.waitForEvent("download", { timeout: 90_000 });
    await page.getByRole("button", { name: "Export as MP4" }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toMatch(/^atelino-video-.*\.mp4$/);
    expect((await bytesOf(d)).subarray(4, 8).toString("latin1")).toBe("ftyp");
    await expect(page.getByText(/^Done: /)).toBeVisible();
  });
});

test.describe("Video editor timeline", () => {
  test("VE-H2 files dropped on the editor join it; the timeline seeks by click, drag and while playing", async ({ page }) => {
    await page.goto("/tools/video-editor/");
    await page.getByRole("button", { name: "Try with two sample clips" }).click();
    await expect(page.getByRole("button", { name: /^Clip 2:/ })).toBeVisible({ timeout: 30_000 });

    // Two photos dropped on the editor become clips 3 and 4.
    await page.evaluate(async () => {
      const dt = new DataTransfer();
      for (const name of ["a.png", "b.png"]) {
        const c = document.createElement("canvas");
        c.width = 320; c.height = 180;
        const g = c.getContext("2d")!;
        g.fillStyle = name === "a.png" ? "#c33" : "#33c";
        g.fillRect(0, 0, 320, 180);
        const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/png"));
        dt.items.add(new File([blob], name, { type: "image/png" }));
      }
      const target = document.querySelector("[aria-label='Timeline']")!;
      target.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
      target.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
    });
    await expect(page.getByRole("button", { name: /^Clip 4: b\.png/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("0:00.0 / 0:13.0")).toBeVisible();

    const timeline = page.getByRole("region", { name: "Timeline" });
    const ruler = timeline.getByText("0:10", { exact: true });
    const box = (await ruler.boundingBox())!;
    await page.mouse.click(box.x + 1, box.y + box.height / 2);
    await expect(page.getByLabel("Playhead")).toHaveValue(/^(9\.[6-9]|10\.[0-4])/);

    // Drag along the ruler.
    const start = (await timeline.getByText("0:02", { exact: true }).boundingBox())!;
    const end = (await timeline.getByText("0:12", { exact: true }).boundingBox())!;
    await page.mouse.move(start.x + 1, start.y + 4);
    await page.mouse.down();
    await page.mouse.move(end.x + 1, end.y + 4, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByLabel("Playhead")).toHaveValue(/^(11\.[6-9]|12\.[0-4])/);

    // Moving the playhead while playing carries on from the new place.
    await page.getByLabel("Playhead").fill("1");
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForTimeout(400);
    await page.getByLabel("Playhead").fill("8");
    await page.waitForTimeout(500);
    const now = Number(await page.getByLabel("Playhead").inputValue());
    expect(now).toBeGreaterThan(8);
    expect(now).toBeLessThan(10);
  });
});

test.describe("Video editor order", () => {
  test("VE-H3 a clip is dragged after the others, and moved back with Alt+arrow", async ({ page }) => {
    await page.goto("/tools/video-editor/");
    await page.getByRole("button", { name: "Try with two sample clips" }).click();
    await expect(page.getByRole("button", { name: /^Clip 2:/ })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("button", { name: /^Clip 1: sample-1\.mp4/ })).toBeVisible();

    await page.getByRole("region", { name: "Timeline" }).scrollIntoViewIfNeeded();
    const first = (await page.getByRole("button", { name: /^Clip 1:/ }).boundingBox())!;
    const second = (await page.getByRole("button", { name: /^Clip 2:/ }).boundingBox())!;
    await page.mouse.move(first.x + 20, first.y + first.height / 2);
    await page.mouse.down();
    await page.mouse.move(second.x + second.width - 5, first.y + first.height / 2, { steps: 10 });
    await page.mouse.up();
    await expect(page.getByRole("button", { name: /^Clip 1: sample-2\.mp4/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Clip 2: sample-1\.mp4/ })).toBeVisible();
    // The moved clip is selected and the playhead sits at its new start.
    await expect(page.getByRole("heading", { name: "Clip 2 of 2" })).toBeVisible();
    await expect(page.getByLabel("Playhead")).toHaveValue(/^3(\.0)?/);

    await page.getByRole("button", { name: /^Clip 2:/ }).focus();
    await page.keyboard.press("Alt+ArrowLeft");
    await expect(page.getByRole("button", { name: /^Clip 1: sample-1\.mp4/ })).toBeVisible();
    await page.keyboard.press("Control+z");
    await expect(page.getByRole("button", { name: /^Clip 1: sample-2\.mp4/ })).toBeVisible();
  });
});

test.describe("Video editor speed", () => {
  test("VE-H4 a clip played at 2× is half as long on the timeline and in the exported file", async ({ page }) => {
    await page.goto("/tools/video-editor/");
    await page.getByRole("button", { name: "Try with two sample clips" }).click();
    await expect(page.getByRole("button", { name: /^Clip 2:/ })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("0:00.0 / 0:07.0")).toBeVisible();

    await page.getByRole("button", { name: /^Clip 1:/ }).click();
    await page.getByRole("group", { name: "Quick speeds" }).getByRole("button", { name: "2×" }).click();
    await expect(page.getByRole("button", { name: /^Clip 1: 2× sample-1\.mp4, 0:02\.0/ })).toBeVisible();
    await expect(page.getByText(/0:05\.0$/).first()).toBeVisible();
    await page.getByLabel("Speed", { exact: true }).fill("0.5");
    await expect(page.getByRole("button", { name: /^Clip 1: 0\.5× sample-1\.mp4, 0:08\.0/ })).toBeVisible();
    await page.getByRole("toolbar").getByRole("button", { name: "Undo" }).click();
    await expect(page.getByRole("button", { name: /^Clip 1: 2× sample-1\.mp4, 0:02\.0/ })).toBeVisible();
    await expectAccessible(page);

    await page.getByRole("button", { name: "Back to the video settings" }).click();
    const dl = page.waitForEvent("download", { timeout: 90_000 });
    await page.getByRole("button", { name: "Export as MP4" }).click();
    const file = (await (await dl).path())!;
    const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString());
    expect(seconds).toBeGreaterThan(4.8);
    expect(seconds).toBeLessThan(5.3);
  });
});

test.describe("Office files", () => {
  // The preview frame runs no scripts by design; the accessibility checker tries to, and is refused.
  test.beforeEach(({ guard }) => guard.allowConsole(/Blocked script execution in 'about:blank'/));

  test("WP-H1 a Word document is laid out and can be printed", async ({ page }) => {
    await page.goto("/tools/word-to-pdf/");
    await page.locator("input[type=file]").first().setInputFiles(await docx("letter.docx"));
    const frame = page.frameLocator("iframe[title='Preview of the document']");
    await expect(frame.getByText("Quarterly letter")).toBeVisible();
    await expect(frame.getByText("North")).toBeVisible();
    await expectAccessible(page);
    // The print window can't be driven in a test: check the button asks the frame to print.
    await page.evaluate(() => {
      const f = document.querySelector<HTMLIFrameElement>("iframe")!;
      (f.contentWindow as Window & { printed?: boolean }).print = () => { (window as Window & { printed?: boolean }).printed = true; };
    });
    await page.getByRole("button", { name: "Save as PDF" }).click();
    expect(await page.evaluate(() => (window as Window & { printed?: boolean }).printed)).toBe(true);
  });

  test("XP-H1 Excel sheets become tables; sheets can be left out", async ({ page }) => {
    await page.goto("/tools/excel-to-pdf/");
    await page.locator("input[type=file]").first().setInputFiles(await xlsx("prices.xlsx"));
    const frame = page.frameLocator("iframe[title='Preview of the sheets']");
    await expect(frame.getByRole("columnheader", { name: "Product" })).toBeVisible();
    await expect(frame.getByRole("cell", { name: "4,200" })).toBeVisible();
    await expect(frame.getByRole("heading", { name: "Notes" })).toBeVisible();
    await page.getByText("Notes", { exact: true }).click();
    await expect(frame.getByRole("heading", { name: "Notes" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Save as PDF" })).toBeEnabled();
    await expectAccessible(page);
  });
});
