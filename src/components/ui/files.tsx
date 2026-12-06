"use client";

import { clsx } from "clsx";
import { AlertCircle, ArrowDown, ArrowUp, CheckCircle2, FileText, ShieldCheck, Upload, X } from "lucide-react";
import { useId, useRef, useState, type DragEvent, type ReactNode } from "react";
import { Button, IconButton } from "./button";
import { ProgressBar } from "./feedback";
import { useT } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";

export type DropState = "idle" | "over" | "rejected" | "disabled";

type DropZoneProps = {
  title: string;
  accept: string[]; // ".pdf", "image/*"...
  acceptLabel: string; // "PDF", "JPEG, PNG, WebP"...
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  onSample?: () => void;
  sampleLabel?: string;
  disabled?: boolean;
  extra?: ReactNode; // home: paste + search buttons
  /** Force a visual state, for the /design-system page only. */
  previewState?: DropState;
};

function matches(file: File, accept: string[]) {
  if (accept.length === 0) return true;
  const name = file.name.toLowerCase();
  return accept.some((a) =>
    a.startsWith(".") ? name.endsWith(a) : a.endsWith("/*") ? file.type.startsWith(a.slice(0, -1)) : file.type === a,
  );
}

export function DropZone({
  title, accept, acceptLabel, multiple, onFiles, onSample, sampleLabel: sampleLabelProp, disabled, extra, previewState,
}: DropZoneProps) {
  const tr = useT();
  const sampleLabel = sampleLabelProp ?? tr("Use a sample");
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<DropState>("idle");
  const [announce, setAnnounce] = useState("");
  const hintId = useId();
  const shown: DropState = previewState ?? (disabled ? "disabled" : state);

  function take(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    const ok = files.filter((f) => matches(f, accept));
    if (!ok.length) {
      setState("rejected");
      setAnnounce(tr("That file type isn't supported here. Use {types}.", { types: acceptLabel }));
      return;
    }
    setState("idle");
    setAnnounce(tr(ok.length > 1 ? "{n} files added" : "{n} file added", { n: ok.length }) + (ok.length < files.length ? tr(", {n} skipped", { n: files.length - ok.length }) : "") + ".");
    onFiles(multiple ? ok : ok.slice(0, 1));
  }

  const drag = {
    onDragOver: (e: DragEvent) => {
      if (disabled) return;
      e.preventDefault();
      setState("over");
    },
    onDragLeave: () => setState((s) => (s === "over" ? "idle" : s)),
    onDrop: (e: DragEvent) => {
      if (disabled) return;
      e.preventDefault();
      take(e.dataTransfer.files);
    },
  };

  return (
    <div
      {...drag}
      className={clsx(
        "flex flex-col items-center gap-3 rounded-lg border-2 border-dashed px-6 py-10 text-center transition-colors duration-[var(--tk-motion-fast)]",
        shown === "idle" && "border-border-strong bg-surface",
        shown === "over" && "border-accent bg-accent-soft",
        shown === "rejected" && "border-danger bg-danger-soft",
        shown === "disabled" && "border-border bg-surface opacity-60",
      )}
    >
      {shown === "rejected" ? (
        <AlertCircle className="size-7 text-danger" aria-hidden="true" />
      ) : (
        <Upload className="size-7 text-accent" aria-hidden="true" />
      )}
      <p className="text-lg font-semibold">
        {shown === "over" ? tr("Drop to open") : shown === "rejected" ? tr("That file type isn't supported here") : title}
      </p>
      <p id={hintId} className="font-mono text-xs tracking-wide text-muted">
        {acceptLabel}
      </p>
      <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
        <Button variant="primary" onClick={() => input.current?.click()} disabled={shown === "disabled"} aria-describedby={hintId}>
          {multiple ? tr("Choose files") : tr("Choose file")}
        </Button>
        {onSample && (
          <Button variant="secondary" onClick={onSample} disabled={shown === "disabled"}>
            {sampleLabel}
          </Button>
        )}
        {extra}
      </div>
      <p className="flex items-center gap-1.5 text-sm font-medium text-success">
        <ShieldCheck className="size-4" aria-hidden="true" />
        {tr("Runs on your device · 0 bytes sent")}</p>
      <input
        ref={input}
        type="file"
        hidden
        multiple={multiple}
        accept={accept.join(",")}
        onChange={(e) => {
          take(e.target.files);
          e.target.value = "";
        }}
      />
      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

export type FileRowStatus = "ready" | "working" | "done" | "error";

export function formatBytes(n: number, locale: Locale = "en") {
  const fr = locale === "fr";
  const [b, k, m, g] = fr ? ["o", "Ko", "Mo", "Go"] : ["B", "KB", "MB", "GB"];
  const num = (x: number, d: number) => (fr ? x.toFixed(d).replace(".", ",") : x.toFixed(d));
  if (n < 1024) return `${n} ${b}`;
  if (n < 1024 ** 2) return `${num(n / 1024, 1)} ${k}`;
  if (n < 1024 ** 3) return `${num(n / 1024 ** 2, 1)} ${m}`;
  return `${num(n / 1024 ** 3, 2)} ${g}`;
}

function middleTruncate(name: string, max = 42) {
  if (name.length <= max) return name;
  const keep = Math.floor((max - 1) / 2);
  return `${name.slice(0, keep)}…${name.slice(-keep)}`;
}

type FileRowProps = {
  name: string;
  size: number;
  meta?: string;
  status: FileRowStatus;
  progress?: number;
  error?: string;
  index: number;
  total: number;
  onMove?: (dir: -1 | 1) => void;
  onRemove?: () => void;
};

export function FileRow({ name, size, meta, status, progress, error, index, total, onMove, onRemove }: FileRowProps) {
  const tr = useT();
  return (
    <li className={clsx("flex items-center gap-3 rounded-md border bg-surface px-3 py-2", status === "error" ? "border-danger" : "border-border")}>
      <span className="w-5 text-right font-mono text-xs text-muted tabular-nums" aria-hidden="true">
        {index + 1}
      </span>
      <FileText className="size-5 shrink-0 text-muted" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold" title={name}>
          {middleTruncate(name)}
        </p>
        <p className="text-xs text-muted">
          {formatBytes(size, tr.locale)}
          {meta && ` · ${meta}`}
        </p>
        {status === "working" && (
          <div className="mt-1.5">
            <ProgressBar value={progress} label={tr("Processing {name}", { name })} />
          </div>
        )}
        {status === "error" && error && <p className="mt-1 text-xs font-medium text-danger">{error}</p>}
      </div>
      {status === "done" && <CheckCircle2 className="size-5 text-success" aria-label={tr("Done")} />}
      {status === "error" && <AlertCircle className="size-5 text-danger" aria-label={tr("Failed")} />}
      <div className="flex items-center">
        {onMove && (
          <>
            <IconButton size="sm" aria-label={tr("Move {name} up", { name })} disabled={index === 0} onClick={() => onMove(-1)}>
              <ArrowUp className="size-4" aria-hidden="true" />
            </IconButton>
            <IconButton size="sm" aria-label={tr("Move {name} down", { name })} disabled={index === total - 1} onClick={() => onMove(1)}>
              <ArrowDown className="size-4" aria-hidden="true" />
            </IconButton>
          </>
        )}
        {onRemove && (
          <IconButton size="sm" aria-label={tr("Remove {name}", { name })} onClick={onRemove}>
            <X className="size-4" aria-hidden="true" />
          </IconButton>
        )}
      </div>
    </li>
  );
}
