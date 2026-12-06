"use client";

import Link from "@/components/ui/link";
import { useLocalePush } from "@/lib/i18n/client";
import { ClipboardPaste, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CategoryDot } from "@/components/ui/display";
import { useToast } from "@/components/ui/feedback";
import { DropZone } from "@/components/ui/files";
import { Field, Textarea } from "@/components/ui/forms";
import { useShell } from "@/components/shell/app-shell";
import { sendTo } from "@/lib/inbox";
import { TOOLS, toolHref, type Tool } from "@/lib/registry";
import { toolsForFiles, toolsForText } from "@/lib/route";
import { useT } from "@/lib/i18n/client";

const ACCEPT = Array.from(new Set(TOOLS.flatMap((t) => t.accepts)));

type Choice = { tools: Tool[]; files?: File[]; text?: string; label: string };

export function HomeDrop() {
  const tr = useT();
  const push = useLocalePush();
  const toast = useToast();
  const { openSearch } = useShell();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [manualPaste, setManualPaste] = useState(false);
  const [nothing, setNothing] = useState<string | null>(null);

  function open(tool: Tool, item: { files?: File[]; text?: string }) {
    sendTo(tool.slug, item);
    push(toolHref(tool.slug));
  }

  async function onFiles(files: File[]) {
    setNothing(null);
    const { tools } = await toolsForFiles(files);
    const label = files.length > 1 ? tr("{n} files", { n: files.length }) : files[0].name;
    if (tools.length === 0) setNothing(tr("No tool here opens {label} yet.", { label }));
    else if (tools.length === 1) open(tools[0], { files });
    else setChoice({ tools, files, label });
  }

  function onText(text: string) {
    setNothing(null);
    const { tools } = toolsForText(text);
    if (tools.length === 0) setNothing(tr("That text doesn't match a tool yet. Try search instead."));
    else if (tools.length === 1) open(tools[0], { text });
    else setChoice({ tools, text, label: tr("your text") });
  }

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        toast(tr("Your clipboard is empty"), "info");
        return;
      }
      onText(text);
    } catch {
      // Clipboard read blocked: fall back to a box the user pastes into.
      setManualPaste(true);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <DropZone
        title={tr("Drop a file or paste text. It stays on this device.")}
        accept={ACCEPT}
        acceptLabel={tr("PDF · images · JSON · CSV")}
        multiple
        onFiles={onFiles}
        extra={
          <>
            <Button variant="secondary" icon={<ClipboardPaste className="size-4" aria-hidden="true" />} onClick={paste}>
              {tr("Paste")}</Button>
            <Button variant="ghost" icon={<Search className="size-4" aria-hidden="true" />} onClick={openSearch}>
              {tr("Find a tool")}</Button>
          </>
        }
      />

      {manualPaste && (
        <div className="rounded-lg border border-border bg-surface p-4">
          <Field label={tr("Paste here")} hint={tr("Your browser didn't let the page read the clipboard. Press Ctrl V or ⌘ V in this box.")}>
            {({ id, describedBy }) => (
              <Textarea
                id={id}
                mono
                rows={4}
                autoFocus
                aria-describedby={describedBy}
                onPaste={(e) => {
                  const text = e.clipboardData.getData("text");
                  if (text.trim()) {
                    e.preventDefault();
                    setManualPaste(false);
                    onText(text);
                  }
                }}
              />
            )}
          </Field>
        </div>
      )}

      {nothing && (
        <p role="status" className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning">
          {nothing}{" "}
          <Link href="/contact/" className="font-semibold underline">
            {tr("Ask for a tool")}</Link>
        </p>
      )}

      {choice && (
        <div role="dialog" aria-labelledby="pick-title" className="rounded-lg border border-border bg-surface p-4">
          <p id="pick-title" className="font-semibold">
            {tr("Open {label} with…", { label: choice.label })}</p>
          <ul className="mt-3 flex flex-col gap-2">
            {choice.tools.map((t) => (
              <li key={t.slug}>
                <button
                  type="button"
                  onClick={() => open(t, { files: choice.files, text: choice.text })}
                  className="flex w-full items-center gap-3 rounded-md border border-border px-3 py-2 text-left hover:border-border-strong"
                >
                  <CategoryDot category={t.category} />
                  <span className="font-semibold">{tr(t.name)}</span>
                  <span className="truncate text-sm text-muted">{tr(t.short)}</span>
                </button>
              </li>
            ))}
          </ul>
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => setChoice(null)}>
            {tr("Cancel")}</Button>
        </div>
      )}
    </div>
  );
}
