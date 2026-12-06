"use client";

import { clsx } from "clsx";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useT } from "@/lib/i18n/client";

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={clsx("size-4 animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function ProgressBar({ value, label }: { value?: number; label: string }) {
  const indeterminate = value === undefined;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={indeterminate ? undefined : Math.round(value * 100)}
      className="h-1.5 w-full overflow-hidden rounded-pill bg-surface-2"
    >
      <div
        className="h-full rounded-pill bg-accent transition-[width] duration-[var(--tk-motion-base)]"
        style={
          indeterminate
            ? {
                width: "100%",
                backgroundImage:
                  "repeating-linear-gradient(45deg, transparent 0 10px, rgba(255,255,255,.35) 10px 20px)",
                backgroundSize: "40px 100%",
                animation: "tk-indeterminate 1s linear infinite",
              }
            : { width: `${Math.max(0, Math.min(1, value)) * 100}%` }
        }
      />
    </div>
  );
}

type StatusTone = "neutral" | "success" | "error";

export function StatusBar({ tone = "neutral", children }: { tone?: StatusTone; children: ReactNode }) {
  const tr = useT();
  const Icon = tone === "success" ? CheckCircle2 : tone === "error" ? AlertCircle : Info;
  return (
    <div
      aria-live="polite"
      className={clsx(
        "flex min-h-10 items-center gap-2 rounded-md px-3 text-sm",
        tone === "neutral" && "bg-surface-2 text-secondary",
        tone === "success" && "bg-success-soft text-success",
        tone === "error" && "bg-danger-soft text-danger",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span>{typeof children === "string" ? tr(children) : children}</span>
    </div>
  );
}

// ---------- Toasts ----------

type ToastTone = "success" | "error" | "info";
type Toast = { id: number; tone: ToastTone; message: string };
const ToastCtx = createContext<(message: string, tone?: ToastTone) => void>(() => {});

export function useToast() {
  return useContext(ToastCtx);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback((message: string, tone: ToastTone = "success") => {
    const id = next.current++;
    setToasts((t) => [...t.slice(-2), { id, tone, message }]);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 lg:inset-x-auto lg:right-4 lg:items-end">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDone={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

function ToastItem({ toast, onDone }: { toast: Toast; onDone: () => void }) {
  const tr = useT();
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const id = setTimeout(onDone, 4000);
    return () => clearTimeout(id);
  }, [paused, onDone]);
  const Icon = toast.tone === "success" ? CheckCircle2 : toast.tone === "error" ? AlertCircle : Info;
  return (
    <div
      role={toast.tone === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="pointer-events-auto flex max-w-sm items-center gap-3 rounded-lg border border-border bg-surface py-2 pl-3 pr-2 text-sm shadow-pop"
    >
      <Icon
        aria-hidden="true"
        className={clsx("size-4 shrink-0", toast.tone === "success" && "text-success", toast.tone === "error" && "text-danger", toast.tone === "info" && "text-accent")}
      />
      <span className="text-text">{tr(toast.message)}</span>
      <button type="button" onClick={onDone} aria-label={tr("Dismiss")} className="ml-1 rounded-sm p-1 text-muted hover:bg-surface-2 hover:text-text">
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
