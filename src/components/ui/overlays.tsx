"use client";

import Link from "@/components/ui/link";
import * as Dialog from "@radix-ui/react-dialog";
import { clsx } from "clsx";
import { Search, Star } from "lucide-react";
import { useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "./button";
import { CategoryDot, Kbd, type CategoryColor } from "./display";
import { useT } from "@/lib/i18n/client";

/** Shows ⌘K on Apple platforms and Ctrl K elsewhere, after mount (the server can't know). */
export function ShortcutHint() {
  const tr = useT();
  const mac = useSyncExternalStore(
    () => () => {},
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => null,
  );
  if (mac === null) return <Kbd className="invisible">{tr("⌘K")}</Kbd>;
  return <Kbd>{mac ? "⌘K" : tr("Ctrl K")}</Kbd>;
}

export function SearchTrigger({ variant = "field", onOpen }: { variant?: "field" | "button"; onOpen: () => void }) {
  const tr = useT();
  if (variant === "button")
    return (
      <Button variant="secondary" size="sm" icon={<Search className="size-4" aria-hidden="true" />} onClick={onOpen}>
        {tr("Search")}</Button>
    );
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex h-10 w-full items-center gap-2 rounded-md border border-border-input bg-surface px-3 text-left text-sm text-muted transition-colors hover:border-border-strong"
    >
      <Search className="size-4" aria-hidden="true" />
      <span className="flex-1">{tr("Search tools…")}</span>
      <ShortcutHint />
    </button>
  );
}

const SaveIcon = Star;
export function SaveToggle({ saved, onToggle }: { saved: boolean; onToggle: () => void }) {
  const tr = useT();
  return (
    <Button
      variant="secondary"
      size="sm"
      aria-pressed={saved}
      onClick={onToggle}
      icon={<SaveIcon className={clsx("size-4", saved && "fill-accent text-accent")} aria-hidden="true" />}
    >
      {saved ? tr("Saved") : tr("Save")}
    </Button>
  );
}

export type PaletteItem = { slug: string; name: string; description: string; category: CategoryColor };

type PaletteProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: PaletteItem[];
  emptyItems?: PaletteItem[]; // shown with an empty query
  onPick: (item: PaletteItem) => void;
  /** Ranking function. Defaults to a substring match over name and description. */
  search?: (q: string) => PaletteItem[];
};

/** Search palette shell. Real ranking (MiniSearch + synonyms) is plugged in at build time; this filters by substring. */
export function CommandPalette({ open, onOpenChange, items, emptyItems = [], onPick, search }: PaletteProps) {
  const tr = useT();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  // The palette opens from several places (buttons, shortcuts), not a Radix Trigger,
  // so remember what had focus and give it back on close.
  const opener = useRef<HTMLElement | null>(null);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return emptyItems;
    if (search) return search(q);
    return items.filter((i) => `${i.name} ${i.description}`.toLowerCase().includes(s)).slice(0, 8);
  }, [q, items, emptyItems, search]);

  function change(next: boolean) {
    if (!next) {
      setQ("");
      setActive(0);
    }
    onOpenChange(next);
  }

  return (
    <Dialog.Root open={open} onOpenChange={change}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-text/40" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={() => {
            const el = document.activeElement;
            opener.current = el instanceof HTMLElement && el !== document.body ? el : null;
          }}
          onCloseAutoFocus={(e) => {
            if (opener.current?.isConnected) {
              e.preventDefault();
              opener.current.focus();
            }
          }}
          className="fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-[640px] -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-surface shadow-pop"
        >
          <Dialog.Title className="sr-only">{tr("Search tools")}</Dialog.Title>
          <div className="flex items-center gap-2 border-b border-border px-4">
            <Search className="size-5 text-muted" aria-hidden="true" />
            {/* No autoFocus: Radix focuses this first field after it records the opener. */}
            <input
              role="combobox"
              aria-expanded={results.length > 0}
              aria-controls={listId}
              aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
              aria-label={tr("Search tools")}
              placeholder={tr("Search tools…")}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(a + 1, results.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(a - 1, 0));
                } else if (e.key === "Enter" && results[active]) {
                  e.preventDefault();
                  onPick(results[active]);
                }
              }}
              className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
            />
            <Kbd>{tr("Esc")}</Kbd>
          </div>
          {results.length > 0 ? (
            <ul id={listId} role="listbox" aria-label={q ? tr("Results") : tr("Suggested tools")} className="max-h-[50vh] overflow-y-auto p-2">
              {!q && <li role="presentation" className="px-3 pb-1 pt-2 text-xs font-semibold text-muted">{tr("Suggested")}</li>}
              {results.map((r, i) => (
                <li
                  key={r.slug}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => onPick(r)}
                  className={clsx("flex cursor-pointer items-center gap-3 rounded-md px-3 py-2", i === active && "bg-surface-2")}
                >
                  <CategoryDot category={r.category} />
                  <span className="font-semibold">{r.name}</span>
                  <span className="truncate text-sm text-muted">{r.description}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-5 py-8 text-center text-sm text-muted">
              {tr("No tool matches “{q}”.", { q })} <Link className="font-semibold text-accent underline" href="/contact/">{tr("Ask for it")}</Link>
            </div>
          )}
          <div className="flex items-center gap-4 border-t border-border bg-surface-2 px-4 py-2 text-xs text-muted">
            <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> {tr("move")}</span>
            <span className="flex items-center gap-1"><Kbd>{tr("Enter")}</Kbd> {tr("open")}</span>
            <span className="flex items-center gap-1"><Kbd>{tr("Esc")}</Kbd> {tr("close")}</span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

type ConfirmProps = {
  trigger: ReactNode;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
};

export function ConfirmDialog({ trigger, title, body, confirmLabel, danger, onConfirm }: ConfirmProps) {
  const tr = useT();
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-text/40" />
        <Dialog.Content
          role={danger ? "alertdialog" : "dialog"}
          onOpenAutoFocus={(e) => {
            // Start on Cancel so Enter never confirms a destructive action by accident.
            e.preventDefault();
            (document.querySelector("[data-confirm-cancel]") as HTMLElement | null)?.focus();
          }}
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-6 shadow-pop"
        >
          <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-secondary">{body}</Dialog.Description>
          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button variant="secondary" data-confirm-cancel>
                {tr("Cancel")}</Button>
            </Dialog.Close>
            <Button
              variant={danger ? "danger" : "primary"}
              onClick={() => {
                onConfirm();
                setOpen(false);
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
