"use client";

import { Copy, Download, RotateCcw, ScanText } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar, StatusBar, useToast } from "@/components/ui/feedback";
import { DropZone } from "@/components/ui/files";
import { Field, Select, Textarea } from "@/components/ui/forms";
import { IMAGE_ACCEPT, IMAGE_LABEL, useImageFile, useObjectUrl } from "@/components/pages/image-intake";
import { createOcr, scanSample, type OcrLang } from "@/lib/ocr";
import { baseName, copyText, downloadBlob } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { intlLocale } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";

/** The language picker shared by the OCR tools. */
export function OcrLanguage({ value, onChange, disabled }: { value: OcrLang; onChange: (v: OcrLang) => void; disabled?: boolean }) {
  const tr = useT();
  return (
    <Field label={tr("Language of the text")}>
      {({ id }) => (
        <Select id={id} className="w-auto!" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as OcrLang)}>
          <option value="fra">{tr("French")}</option>
          <option value="eng">{tr("English")}</option>
          <option value="fra+eng">{tr("French and English")}</option>
        </Select>
      )}
    </Field>
  );
}

export default function ImageToText() {
  const tr = useT();
  const toast = useToast();
  const { image, error, setError, open, reset } = useImageFile("image-to-text");
  const url = useObjectUrl(image?.file ?? null);
  const [lang, setLang] = useState<OcrLang>(tr.locale === "fr" ? "fra" : "eng");
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{ file: File; lang: OcrLang; text: string; confidence: number } | null>(null);

  const [seen, setSeen] = useState<File | null>(null);
  if (image && image.file !== seen) {
    setSeen(image.file);
    setResult(null);
  }
  const text = result && image && result.file === image.file && result.lang === lang ? result.text : "";

  useEffect(() => {
    publishOutput("image-to-text", text ? { text } : null);
  }, [text]);

  async function run() {
    if (!image) return;
    setError(null);
    setProgress(0);
    let ocr: Awaited<ReturnType<typeof createOcr>> | null = null;
    try {
      ocr = await createOcr(lang, (p) => setProgress(p));
      const page = await ocr.read(image.file);
      setResult({ file: image.file, lang, text: page.text, confidence: page.confidence });
    } catch {
      setError(tr("The text couldn't be read. Try again, or try a sharper picture."));
    } finally {
      await ocr?.stop();
      setProgress(null);
    }
  }

  async function sample() {
    const blob = await scanSample([tr("Delivery note"), tr("Order 2047, sent on 3 March."), tr("Two boxes of paper, one printer cartridge."), tr("Signed on receipt by the customer.")], 1240, 520);
    await open(new File([blob], "sample-scan.jpg", { type: "image/jpeg" }));
  }

  if (!image) {
    return (
      <div className="flex flex-col gap-3">
        <DropZone title={tr("Drop a photo or scan of some text")} accept={IMAGE_ACCEPT} acceptLabel={`${IMAGE_LABEL} · ${tr("up to 50 MB")}`} onFiles={(f) => void open(f[0])} onSample={() => void sample()} sampleLabel={tr("Try a sample scan")} />
        {error && <StatusBar tone="error">{error}</StatusBar>}
      </div>
    );
  }

  const busy = progress !== null;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="flex flex-col gap-3">
          {url && (
            // eslint-disable-next-line @next/next/no-img-element -- the user's own picture, shown from memory
            <img src={url} alt={tr("Your picture")} className="max-h-96 w-full rounded-md border border-border bg-surface-2 object-contain" />
          )}
          <div className="flex flex-wrap items-end gap-3">
            <OcrLanguage value={lang} onChange={setLang} disabled={busy} />
            <Button variant="primary" loading={busy} icon={<ScanText className="size-4" aria-hidden="true" />} onClick={() => void run()}>{tr("Read the text")}</Button>
            <Button variant="ghost" disabled={busy} icon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => { setResult(null); reset(); }}>{tr("Choose another picture")}</Button>
          </div>
          {busy && <ProgressBar value={progress || undefined} label={progress ? tr("Reading the text") : tr("Loading the reader (about 5 MB, once)")} />}
        </div>
        <div className="flex flex-col gap-3">
          <Field label={tr("Text found")}>
            {({ id }) => <Textarea id={id} rows={14} readOnly value={text} placeholder={tr("Press Read the text.")} />}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={!text} icon={<Copy className="size-4" aria-hidden="true" />} onClick={async () => {
              const ok = await copyText(text);
              toast(ok ? tr("Copied to clipboard") : tr("Your browser blocked copying. Select the result and copy it."), ok ? "success" : "error");
            }}>{tr("Copy")}</Button>
            <Button variant="secondary" disabled={!text} icon={<Download className="size-4" aria-hidden="true" />} onClick={() => downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), `${baseName(image.file.name)}.txt`)}>{tr("Download .txt")}</Button>
          </div>
        </div>
      </div>
      <div aria-live="polite">
        {error ? (
          <StatusBar tone="error">{error}</StatusBar>
        ) : result && !text && result.file === image.file && result.lang === lang ? (
          <StatusBar tone="error">{tr("No text found in this picture.")}</StatusBar>
        ) : text ? (
          <StatusBar tone="success">
            {tr("{words} words read.", { words: words.toLocaleString(intlLocale(tr.locale)) })}{" "}
            {result!.confidence < 70 ? tr("Some words may be wrong: check the text against the picture.") : ""}
          </StatusBar>
        ) : null}
      </div>
    </div>
  );
}
