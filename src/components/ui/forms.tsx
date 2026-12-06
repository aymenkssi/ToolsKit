"use client";

import { clsx } from "clsx";
import { AlertCircle } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { useT } from "@/lib/i18n/client";

const control =
  "w-full rounded-md border border-border-input bg-surface text-text placeholder:text-muted " +
  "transition-colors duration-[var(--tk-motion-fast)] hover:border-border-strong " +
  "focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-0 " +
  "aria-invalid:border-danger disabled:opacity-50 read-only:bg-surface-2";

type FieldProps = {
  label: string;
  hideLabel?: boolean;
  hint?: ReactNode;
  error?: string;
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
};

export function Field({ label, hideLabel, hint, error, children }: FieldProps) {
  const tr = useT();
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={clsx("text-sm font-semibold text-text", hideLabel && "sr-only")}>
        {label}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {hint && !error && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} className="flex items-center gap-1.5 text-sm text-danger">
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          {tr(error)}
        </p>
      )}
    </div>
  );
}

export function Input({ className, ...rest }: ComponentProps<"input">) {
  return <input className={clsx(control, "h-10 px-3 text-sm", className)} {...rest} />;
}

export function Textarea({ className, mono, rows = 8, ...rest }: ComponentProps<"textarea"> & { mono?: boolean }) {
  return (
    <textarea
      rows={rows}
      spellCheck={mono ? false : undefined}
      wrap={mono ? "off" : undefined}
      className={clsx(control, "px-3 py-2", mono ? "font-mono text-[13px] leading-5 [tab-size:2]" : "text-sm", className)}
      {...rest}
    />
  );
}

export function Select({ className, children, ...rest }: ComponentProps<"select">) {
  return (
    <select className={clsx(control, "h-10 cursor-pointer px-3 pr-8 text-sm", className)} {...rest}>
      {children}
    </select>
  );
}

type SliderProps = Omit<ComponentProps<"input">, "type"> & {
  label: string;
  format?: (v: number) => string;
  value: number;
};

export function Slider({ label, format = String, value, min = 0, max = 100, className, ...rest }: SliderProps) {
  const id = useId();
  return (
    <div className={clsx("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        <output htmlFor={id} className="font-mono text-sm text-secondary tabular-nums">
          {format(value)}
        </output>
      </div>
      <input id={id} type="range" min={min} max={max} value={value} className="w-full cursor-pointer accent-accent" {...rest} />
      <div className="flex justify-between text-xs text-muted">
        <span>{format(Number(min))}</span>
        <span>{format(Number(max))}</span>
      </div>
    </div>
  );
}

type Option<T extends string> = { value: T; label: string; hint?: string };

/** A set of radio buttons drawn as cards. Arrow keys move between options, as with any radio group. */
export function RadioCards<T extends string>({
  legend, name, value, options, onChange, columns = 2, disabled,
}: { legend: string; name: string; value: T; options: Option<T>[]; onChange: (v: T) => void; columns?: 2 | 3 | 4; disabled?: boolean }) {
  return (
    <fieldset className="flex flex-col gap-1.5" disabled={disabled}>
      <legend className="mb-1.5 text-sm font-semibold text-text">{legend}</legend>
      <div className={clsx("grid grid-cols-1 gap-2", columns === 2 && "sm:grid-cols-2", columns === 3 && "sm:grid-cols-3", columns === 4 && "sm:grid-cols-2 lg:grid-cols-4")}>
        {options.map((o) => (
          <label
            key={o.value}
            className={clsx(
              "flex cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50",
              value === o.value ? "border-accent bg-accent-soft" : "border-border-input bg-surface hover:border-border-strong",
            )}
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="mt-1 accent-[var(--tk-accent)]" />
            <span className="flex flex-col">
              <span className="text-sm font-semibold text-text">{o.label}</span>
              {o.hint && <span className="text-xs text-secondary">{o.hint}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Checkbox({ label, hint, className, ...rest }: Omit<ComponentProps<"input">, "type"> & { label: string; hint?: string }) {
  return (
    <label className={clsx("flex cursor-pointer items-start gap-2.5 text-sm", className)}>
      <input type="checkbox" className="mt-0.5 size-4 accent-[var(--tk-accent)]" {...rest} />
      <span className="flex flex-col">
        <span className="font-semibold text-text">{label}</span>
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </span>
    </label>
  );
}
