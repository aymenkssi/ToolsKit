"use client";

import * as Dialog from "@radix-ui/react-dialog";
import * as Tabs from "@radix-ui/react-tabs";
import { clsx } from "clsx";
import { Eraser, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { StatusBar } from "@/components/ui/feedback";
import { Checkbox, Field, Input } from "@/components/ui/forms";
import { useT } from "@/lib/i18n/client";
import { canvasToImage, prepareImage, trim, type PreparedImage } from "@/lib/image-prep";
import { msg } from "@/lib/i18n";


// Ink colours a signature is usually written in. They are the user's ink, not interface colours.
const INKS = [
  { value: "#111111", label: msg("Black ink") },
  { value: "#1e3a8a", label: msg("Blue ink") },
] as const;

// Handwriting faces most systems have; the browser picks the first one it finds.
const HANDS = [
  { value: "'Segoe Script', 'Bradley Hand', 'Snell Roundhand', cursive", label: msg("Handwritten") },
  { value: "'Brush Script MT', 'Lucida Handwriting', 'Apple Chancery', cursive", label: msg("Brush") },
  { value: "Georgia, 'Times New Roman', serif", label: msg("Classic") },
];

function DrawPad({ ink, onChange }: { ink: string; onChange: (c: HTMLCanvasElement | null) => void }) {
  const tr = useT();
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | null>(null);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const c = ref.current!;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(c.clientWidth * ratio);
    c.height = Math.round(c.clientHeight * ratio);
    const ctx = c.getContext("2d")!;
    ctx.scale(ratio, ratio);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, []);

  const at = (e: React.PointerEvent): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  function clear() {
    const c = ref.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setEmpty(true);
    onChange(null);
  }

  return (
    <div className="flex flex-col gap-2">
      <canvas
        ref={ref}
        aria-label={tr("Signature pad: draw with your mouse, finger or pen")}
        role="img"
        className="h-44 w-full touch-none rounded-md border border-border-input bg-paper"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = at(e);
        }}
        onPointerMove={(e) => {
          if (!last.current) return;
          const ctx = ref.current!.getContext("2d")!;
          const p = at(e);
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.5 * (e.pressure && e.pointerType === "pen" ? 0.6 + e.pressure : 1);
          ctx.beginPath();
          ctx.moveTo(...last.current);
          ctx.lineTo(...p);
          ctx.stroke();
          last.current = p;
          if (empty) setEmpty(false);
        }}
        onPointerUp={() => {
          last.current = null;
          if (!empty) onChange(ref.current);
        }}
      />
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted">{empty ? tr("Sign in the box above.") : tr("Looks good? Press Add to the page.")}</p>
        <Button size="sm" variant="ghost" icon={<Eraser className="size-4" aria-hidden="true" />} onClick={clear} disabled={empty}>{tr("Clear")}</Button>
      </div>
    </div>
  );
}

export function SignatureDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (v: boolean) => void; onDone: (img: PreparedImage) => void }) {
  const tr = useT();
  const [tab, setTab] = useState("draw");
  const [ink, setInk] = useState<string>(INKS[0].value);
  const [drawn, setDrawn] = useState<HTMLCanvasElement | null>(null);
  const [name, setName] = useState("");
  const [hand, setHand] = useState(HANDS[0].value);
  const [upload, setUpload] = useState<File | null>(null);
  const [clearWhite, setClearWhite] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const ready = tab === "draw" ? !!drawn : tab === "type" ? !!name.trim() : !!upload;

  async function done() {
    setError(null);
    try {
      let img: PreparedImage | null = null;
      if (tab === "draw" && drawn) {
        const t = trim(drawn);
        if (t) img = await canvasToImage(t);
      } else if (tab === "type" && name.trim()) {
        const c = document.createElement("canvas");
        const ctx = c.getContext("2d")!;
        const font = `64px ${hand}`;
        ctx.font = font;
        c.width = Math.ceil(ctx.measureText(name.trim()).width + 40);
        c.height = 110;
        ctx.font = font;
        ctx.fillStyle = ink;
        ctx.textBaseline = "middle";
        ctx.fillText(name.trim(), 20, 58);
        img = await canvasToImage(trim(c) ?? c);
      } else if (tab === "upload" && upload) {
        img = await prepareImage(upload, { max: 1200, clearWhite });
      }
      if (!img) return;
      onDone(img);
      onOpenChange(false);
    } catch {
      setError(tr("This image couldn't be opened. Try a PNG or JPEG."));
    }
  }

  const tabClass = "rounded px-3 py-1.5 text-sm font-semibold text-secondary hover:text-text data-[state=active]:bg-surface data-[state=active]:text-text data-[state=active]:shadow-card focus-visible:outline-2 focus-visible:outline-focus";

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-text/40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-xl border border-border bg-surface p-6 shadow-pop">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold">{tr("Your signature")}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-secondary">{tr("It stays on this device and is only added to this PDF.")}</Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <IconButton aria-label={tr("Close")}><X className="size-4" aria-hidden="true" /></IconButton>
            </Dialog.Close>
          </div>

          <Tabs.Root value={tab} onValueChange={setTab} className="flex flex-col gap-4">
            <Tabs.List aria-label={tr("How to sign")} className="inline-flex self-start rounded-md border border-border-input bg-surface-2 p-0.5">
              <Tabs.Trigger value="draw" className={tabClass}>{tr("Draw")}</Tabs.Trigger>
              <Tabs.Trigger value="type" className={tabClass}>{tr("Type")}</Tabs.Trigger>
              <Tabs.Trigger value="upload" className={tabClass}>{tr("Import")}</Tabs.Trigger>
            </Tabs.List>

            {tab !== "upload" && (
              <fieldset className="flex items-center gap-3">
                <legend className="sr-only">{tr("Ink colour")}</legend>
                {INKS.map((i) => (
                  <label key={i.value} className="flex cursor-pointer items-center gap-1.5 text-sm">
                    <input type="radio" name="ink" checked={ink === i.value} onChange={() => setInk(i.value)} className="accent-[var(--tk-accent)]" />
                    <span aria-hidden="true" className="size-3 rounded-full" style={{ background: i.value }} />
                    {tr(i.label)}
                  </label>
                ))}
              </fieldset>
            )}

            <Tabs.Content value="draw" forceMount hidden={tab !== "draw"}>
              <DrawPad ink={ink} onChange={setDrawn} />
            </Tabs.Content>
            <Tabs.Content value="type" className="flex flex-col gap-3">
              <Field label={tr("Your name")}>
                {({ id }) => <Input id={id} value={name} autoComplete="name" onChange={(e) => setName(e.target.value.slice(0, 60))} />}
              </Field>
              <div role="radiogroup" aria-label={tr("Style")} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {HANDS.map((h) => (
                  <label key={h.value} className={clsx("flex cursor-pointer flex-col gap-1 rounded-md border px-3 py-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus", hand === h.value ? "border-accent bg-accent-soft" : "border-border-input")}>
                    <input type="radio" name="hand" className="sr-only" checked={hand === h.value} onChange={() => setHand(h.value)} />
                    <span className="text-xs font-semibold text-muted">{tr(h.label)}</span>
                    <span className="truncate text-2xl" style={{ fontFamily: h.value, color: ink }}>{name.trim() || tr("Your name")}</span>
                  </label>
                ))}
              </div>
            </Tabs.Content>
            <Tabs.Content value="upload" className="flex flex-col gap-3">
              <p className="text-sm text-secondary">{tr("A photo or scan of your signature on white paper works best.")}</p>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" icon={<Upload className="size-4" aria-hidden="true" />} onClick={() => fileInput.current?.click()}>{upload ? tr("Choose another image") : tr("Choose an image")}</Button>
                {upload && <span className="truncate text-sm text-secondary">{upload.name}</span>}
                <input ref={fileInput} type="file" hidden accept="image/png,image/jpeg,image/webp" aria-label={tr("Choose an image")} onChange={(e) => { setUpload(e.target.files?.[0] ?? null); e.target.value = ""; }} />
              </div>
              <Checkbox label={tr("Remove the white background")} hint={tr("The paper becomes see-through, so only the ink shows")} checked={clearWhite} onChange={(e) => setClearWhite(e.target.checked)} />
            </Tabs.Content>
          </Tabs.Root>

          {error && <StatusBar tone="error">{error}</StatusBar>}
          <div className="flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button variant="secondary">{tr("Cancel")}</Button>
            </Dialog.Close>
            <Button variant="primary" disabled={!ready} onClick={() => void done()}>{tr("Add to the page")}</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
