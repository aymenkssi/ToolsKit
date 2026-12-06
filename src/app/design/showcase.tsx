"use client";

import { Download, Heart, History, Moon, Search, ShieldCheck, Sun, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button, IconButton, LinkButton } from "@/components/ui/button";
import {
  Accordion, Badge, Breadcrumb, CategoryCard, CategoryDot, Chip, EmptyState, InfoCard, Kbd,
  NavItem, SettingsRow, SpecTable, ToolCard, type CategoryColor,
} from "@/components/ui/display";
import { ProgressBar, StatusBar, ToastProvider, useToast, Spinner } from "@/components/ui/feedback";
import { DropZone, FileRow } from "@/components/ui/files";
import { Field, Input, Select, Slider, Textarea } from "@/components/ui/forms";
import { CommandPalette, ConfirmDialog, SaveToggle, SearchTrigger, type PaletteItem } from "@/components/ui/overlays";

const CATS: CategoryColor[] = ["images", "pdf", "data", "developer", "text", "design", "files", "utilities", "business", "social", "security", "media"];

const SAMPLE: PaletteItem[] = [
  { slug: "pdf-merge", name: "Merge PDF", description: "Join PDFs in the order you choose", category: "pdf" },
  { slug: "image-compress", name: "Image Compressor", description: "Shrink photos and see the result live", category: "images" },
  { slug: "json-format", name: "JSON Formatter", description: "Tidy, check or minify JSON", category: "data" },
  { slug: "jwt-decode", name: "JWT Decoder", description: "Read a token's header and claims", category: "developer" },
  { slug: "qr", name: "QR Code Maker", description: "Turn a link or text into a QR code", category: "utilities" },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-border py-8">
      <h2 id={id} className="mb-4 text-xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Swatch({ name }: { name: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="size-8 rounded-md border border-border" style={{ background: `var(--tk-${name})` }} />
      <code className="font-mono text-xs text-secondary">{name}</code>
    </div>
  );
}

function Demo() {
  const toast = useToast();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [saved, setSaved] = useState(false);
  const [quality, setQuality] = useState(72);
  const [palette, setPalette] = useState(false);
  const [files, setFiles] = useState([
    { name: "quarterly-report-final-v3-signed.pdf", size: 2_480_000, meta: "12 pages" },
    { name: "appendix.pdf", size: 310_000, meta: "3 pages" },
    { name: "cover.pdf", size: 88_000, meta: "1 page" },
  ]);

  function toggleTheme() {
    const t = theme === "light" ? "dark" : "light";
    setTheme(t);
    document.documentElement.dataset.theme = t;
  }

  function move(i: number, dir: -1 | 1) {
    setFiles((f) => {
      const n = [...f];
      [n[i], n[i + dir]] = [n[i + dir], n[i]];
      return n;
    });
  }

  return (
    <main className="mx-auto max-w-[var(--tk-content-max)] px-4 py-8 lg:px-7">
      <header className="flex flex-wrap items-start justify-between gap-4 pb-6">
        <div>
          <Breadcrumb items={[{ href: "/", label: "Plainbench" }, { label: "Design system" }]} />
          <h1 className="mt-3 text-2xl">Design system</h1>
          <p className="mt-1 text-secondary">Every primitive and its states. The colours are placeholders until the rebrand.</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="success" icon={ShieldCheck}>On-device · nothing uploaded</Badge>
          <IconButton variant="secondary" aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"} onClick={toggleTheme}>
            {theme === "light" ? <Moon className="size-4" aria-hidden="true" /> : <Sun className="size-4" aria-hidden="true" />}
          </IconButton>
        </div>
      </header>

      <Section id="colour" title="Colour roles">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {["bg", "surface", "surface-2", "border", "border-strong", "text", "text-secondary", "text-muted", "accent", "accent-soft", "danger", "success", "warning"].map((n) => (
            <Swatch key={n} name={n} />
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          {CATS.map((c) => (
            <span key={c} className="flex items-center gap-1.5 text-sm text-secondary">
              <CategoryDot category={c} /> {c}
            </span>
          ))}
        </div>
      </Section>

      <Section id="type" title="Type">
        <p className="text-display">Display 56</p>
        <p className="text-2xl">Heading 36</p>
        <p className="text-xl">Heading 24</p>
        <p className="text-lg">Title 18</p>
        <p className="text-base">Body 16. Files stay on your device from start to finish.</p>
        <p className="text-sm text-secondary">Small 14, secondary</p>
        <p className="text-xs text-muted">Caption 12, muted</p>
        <p className="mt-2 font-mono text-sm">PDF · PNG · JPG · WebP · JSON · CSV</p>
      </Section>

      <Section id="buttons" title="Buttons">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger" icon={<Trash2 className="size-4" aria-hidden="true" />}>Danger</Button>
          <Button variant="primary" loading>Merging</Button>
          <Button variant="primary" disabled>Disabled</Button>
          <LinkButton href="/" variant="secondary">Link button</LinkButton>
          <IconButton aria-label="Download" variant="secondary"><Download className="size-4" aria-hidden="true" /></IconButton>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="primary" size="sm">Small</Button>
          <Button variant="primary" size="md">Medium</Button>
          <Button variant="primary" size="lg">Large</Button>
          <SaveToggle saved={saved} onToggle={() => { setSaved(!saved); toast(saved ? "Removed from saved tools" : "Saved to your tools"); }} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-secondary">Next:</span>
          <Chip href="#">Compress PDF</Chip>
          <Chip href="#">Number pages</Chip>
          <Chip href="#">Add a watermark</Chip>
        </div>
      </Section>

      <Section id="badges" title="Badges, keys, feedback">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>Neutral</Badge>
          <Badge tone="success">Success</Badge>
          <Badge tone="accent">New</Badge>
          <Badge tone="danger">Failed</Badge>
          <Kbd>⌘K</Kbd>
          <Kbd>Esc</Kbd>
          <Spinner className="text-accent" />
        </div>
        <div className="mt-4 grid gap-3 sm:max-w-md">
          <ProgressBar value={0.62} label="Merging" />
          <ProgressBar label="Loading tool" />
          <StatusBar tone="success">Valid JSON · 620 B · 14 lines</StatusBar>
          <StatusBar tone="error">Line 4, column 12: unexpected comma</StatusBar>
          <StatusBar>Paste JSON on the left to start</StatusBar>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => toast("Copied to clipboard")}>Success toast</Button>
            <Button size="sm" onClick={() => toast("This PDF is password-protected", "error")}>Error toast</Button>
          </div>
        </div>
      </Section>

      <Section id="forms" title="Form controls">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" hint="Only used to reply to you.">
            {({ id, describedBy, invalid }) => <Input id={id} type="email" placeholder="you@example.com" aria-describedby={describedBy} aria-invalid={invalid || undefined} />}
          </Field>
          <Field label="Email" error="Enter an email address like name@example.com">
            {({ id, describedBy, invalid }) => <Input id={id} defaultValue="name@" aria-describedby={describedBy} aria-invalid={invalid || undefined} />}
          </Field>
          <Field label="Operation">
            {({ id }) => (
              <Select id={id} defaultValue="2">
                <option value="2">Format, 2 spaces</option>
                <option value="4">Format, 4 spaces</option>
                <option value="tab">Format, tabs</option>
                <option value="min">Minify</option>
              </Select>
            )}
          </Field>
          <Slider label="Quality" value={quality} min={10} max={100} format={(v) => `${v}%`} onChange={(e) => setQuality(Number(e.target.value))} />
          <Field label="Input">
            {({ id }) => <Textarea id={id} mono rows={5} defaultValue={'{\n  "name": "Plainbench",\n  "local": true\n}'} />}
          </Field>
          <Field label="Output">
            {({ id }) => <Textarea id={id} mono rows={5} readOnly value={'{"name":"Plainbench","local":true}'} />}
          </Field>
        </div>
      </Section>

      <Section id="drop" title="Drop zone and file queue">
        <div className="grid gap-4 lg:grid-cols-2">
          <DropZone title="Drop PDFs to merge them" accept={[".pdf", "application/pdf"]} acceptLabel="PDF · 2 or more files" multiple onFiles={(f) => toast(`${f.length} file(s) added`)} onSample={() => toast("Sample files loaded", "info")} sampleLabel="Try 2 sample PDFs" />
          <DropZone title="Drop PDFs to merge them" accept={[".pdf"]} acceptLabel="PDF · 2 or more files" multiple onFiles={() => {}} previewState="over" />
          <DropZone title="Drop an image" accept={["image/*"]} acceptLabel="JPEG · PNG · WebP · AVIF" onFiles={() => {}} previewState="rejected" />
          <DropZone title="Drop an image" accept={["image/*"]} acceptLabel="JPEG · PNG · WebP · AVIF" onFiles={() => {}} previewState="disabled" />
        </div>
        <ol className="mt-4 flex flex-col gap-2" aria-label="Files to merge">
          {files.map((f, i) => (
            <FileRow key={f.name} {...f} index={i} total={files.length} status="ready" onMove={(d) => move(i, d)} onRemove={() => setFiles(files.filter((x) => x !== f))} />
          ))}
          <FileRow name="scan-2026.pdf" size={14_200_000} meta="48 pages" status="working" progress={0.4} index={files.length} total={files.length + 3} />
          <FileRow name="contract.pdf" size={540_000} status="error" error="This PDF is password-protected. Unlock it first." index={files.length + 1} total={files.length + 3} onRemove={() => {}} />
          <FileRow name="merged.pdf" size={2_878_000} meta="16 pages" status="done" index={files.length + 2} total={files.length + 3} />
        </ol>
      </Section>

      <Section id="cards" title="Cards and navigation">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SAMPLE.slice(0, 3).map((t) => (
            <ToolCard key={t.slug} href="#" name={t.name} description={t.description} category={t.category} favorite={t.slug === "pdf-merge"} />
          ))}
          <CategoryCard href="#" name="PDF" count={12} description="Merge, split, compress and convert PDFs on your device." category="pdf" />
          <CategoryCard href="#" name="Images" count={9} description="Compress, resize, convert and clean photos." category="images" />
          <ToolCard compact href="#" name="JWT Decoder" description="Read a token's header and claims" category="developer" />
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <nav aria-label="Example sidebar" className="flex w-[248px] flex-col gap-0.5 rounded-lg border border-border bg-surface p-2">
            <div className="mb-2"><SearchTrigger onOpen={() => setPalette(true)} /></div>
            <NavItem href="#" label="Home" active />
            <NavItem href="#" label="All tools" count={15} />
            <NavItem href="#" label="Recent" />
            <p className="px-2.5 pb-1 pt-3 text-xs font-semibold text-muted">Categories</p>
            <NavItem href="#" label="Images" category="images" count={9} />
            <NavItem href="#" label="PDF" category="pdf" count={12} />
            <NavItem href="#" label="Data" category="data" count={6} />
          </nav>
          <div className="flex flex-col items-start gap-3">
            <SearchTrigger variant="button" onOpen={() => setPalette(true)} />
            <Button variant="primary" icon={<Search className="size-4" aria-hidden="true" />} onClick={() => setPalette(true)}>Open search palette</Button>
            <ConfirmDialog
              danger
              title="Clear saved tools and history?"
              body="This removes your saved tools, recent list and theme choice from this browser. Files are never stored, so none are affected."
              confirmLabel="Clear data"
              onConfirm={() => toast("Local data cleared")}
              trigger={<Button variant="secondary" icon={<Trash2 className="size-4" aria-hidden="true" />}>Open confirm dialog</Button>}
            />
          </div>
        </div>
      </Section>

      <Section id="content" title="Content blocks">
        <div className="grid gap-4">
          <InfoCard meta="Updated 6 December 2026 · runs entirely in your browser">
            Merge PDF joins several PDF files into one, in the order you set. The work happens in your browser tab, so the files never leave your device.
          </InfoCard>
          <SpecTable caption="Merge PDF details" rows={[["Input", "PDF files, 2 or more"], ["Output", "One PDF"], ["Size limit", "1 GB per file (your device's memory is the real limit)"], ["Works offline", "Yes, after the first visit"]]} />
          <Accordion items={[{ q: "Are my files uploaded?", a: "No. The tool runs in your browser and makes no network requests with your files." }, { q: "Can I reorder pages?", a: "You can reorder whole files here. Use Organize pages to move single pages." }]} />
          <div className="grid gap-4 sm:grid-cols-2">
            <EmptyState icon={Heart} title="No saved tools yet">Tap Save on any tool to keep it here.</EmptyState>
            <EmptyState icon={History} title="Tools you open will show up here" action={<LinkButton href="#" size="sm" variant="secondary">Browse tools</LinkButton>}>
              Tools you open show up here, on this device only.
            </EmptyState>
          </div>
          <div className="divide-y divide-border rounded-lg border border-border bg-surface px-4">
            <SettingsRow label="Theme" description="Light, dark or match your system." control={<Button size="sm" onClick={toggleTheme}>Switch theme</Button>} />
            <SettingsRow label="Local data" description="Saved tools and recent history kept in this browser." control={<Button size="sm" variant="danger">Clear data</Button>} />
          </div>
        </div>
      </Section>

      <CommandPalette open={palette} onOpenChange={setPalette} items={SAMPLE} emptyItems={SAMPLE.slice(0, 3)} onPick={(i) => { setPalette(false); toast(`Open ${i.name}`, "info"); }} />
    </main>
  );
}

export function Showcase() {
  return (
    <ToastProvider>
      <Demo />
    </ToastProvider>
  );
}
