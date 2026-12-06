import Link from "@/components/ui/link";
import { clsx } from "clsx";
import { ArrowRight, ChevronDown, Star, type LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

export type CategoryColor =
  | "images" | "pdf" | "data" | "developer" | "text" | "design"
  | "files" | "utilities" | "business" | "social" | "security" | "media";

// Static class map so Tailwind sees every class name at build time.
const catBg: Record<CategoryColor, string> = {
  images: "bg-cat-images", pdf: "bg-cat-pdf", data: "bg-cat-data", developer: "bg-cat-developer",
  text: "bg-cat-text", design: "bg-cat-design", files: "bg-cat-files", utilities: "bg-cat-utilities",
  business: "bg-cat-business", social: "bg-cat-social", security: "bg-cat-security", media: "bg-cat-media",
};

export function CategoryDot({ category, className }: { category: CategoryColor; className?: string }) {
  return <span aria-hidden="true" className={clsx("inline-block size-2 shrink-0 rounded-[2px]", catBg[category], className)} />;
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={clsx("inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-border bg-surface-2 px-1 font-mono text-[11px] font-medium text-secondary", className)}>
      {children}
    </kbd>
  );
}

type BadgeTone = "neutral" | "success" | "accent" | "danger";
export function Badge({ tone = "neutral", icon: Icon, children }: { tone?: BadgeTone; icon?: LucideIcon; children: ReactNode }) {
  return (
    <span
      className={clsx(
        "inline-flex h-[22px] items-center gap-1 rounded-pill px-2 text-xs font-semibold",
        tone === "neutral" && "bg-surface-2 text-muted",
        tone === "success" && "bg-success-soft text-success",
        tone === "accent" && "bg-accent-soft text-accent",
        tone === "danger" && "bg-danger-soft text-danger",
      )}
    >
      {Icon && <Icon className="size-3.5" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function Card({ variant = "plain", className, ...rest }: ComponentProps<"div"> & { variant?: "plain" | "sunken" }) {
  return (
    <div
      className={clsx(
        "rounded-lg",
        variant === "plain" && "border border-border bg-surface",
        variant === "sunken" && "bg-surface-2",
        className,
      )}
      {...rest}
    />
  );
}

const interactive =
  "group relative block rounded-lg border border-border bg-surface transition-[border-color,box-shadow] duration-[var(--tk-motion-fast)] " +
  "hover:border-border-strong hover:shadow-card focus-within:border-border-strong";

export function ToolCard({
  href, name, description, category, favorite, compact, favoriteLabel = "Saved",
}: { href: string; name: string; description: string; category?: CategoryColor; favorite?: boolean; compact?: boolean; favoriteLabel?: string }) {
  return (
    <div className={clsx(interactive, compact ? "px-3 py-2.5" : "p-4")}>
      <div className="flex items-start gap-2">
        {category && <CategoryDot category={category} className="mt-[7px]" />}
        <div className="min-w-0 flex-1">
          <Link href={href} className="font-semibold text-text after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none">
            {name}
          </Link>
          <p className={clsx("text-sm text-muted", compact ? "truncate" : "mt-1 line-clamp-2")}>{description}</p>
        </div>
        {favorite && <Star className="size-4 shrink-0 fill-accent text-accent" aria-label={favoriteLabel} />}
      </div>
    </div>
  );
}

const catBar: Record<CategoryColor, string> = {
  images: "before:bg-cat-images", pdf: "before:bg-cat-pdf", data: "before:bg-cat-data", developer: "before:bg-cat-developer",
  text: "before:bg-cat-text", design: "before:bg-cat-design", files: "before:bg-cat-files", utilities: "before:bg-cat-utilities",
  business: "before:bg-cat-business", social: "before:bg-cat-social", security: "before:bg-cat-security", media: "before:bg-cat-media",
};

export function CategoryCard({ href, name, count, description, category }: { href: string; name: string; count: number; description: string; category: CategoryColor }) {
  return (
    <div className={clsx(interactive, "overflow-hidden p-4 pt-5 before:absolute before:inset-x-0 before:top-0 before:h-1", catBar[category])}>
      <div className="flex items-baseline justify-between gap-2">
        <Link href={href} className="font-semibold after:absolute after:inset-0 focus-visible:outline-none">
          {name}
        </Link>
        <span className="text-sm text-muted tabular-nums">{count} {count === 1 ? "tool" : "tools"}</span>
      </div>
      <p className="mt-1 line-clamp-2 text-sm text-muted">{description}</p>
    </div>
  );
}

export function Chip({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-7 items-center gap-1 rounded-pill border border-border bg-surface px-3 text-sm font-medium text-text transition-colors hover:border-border-strong"
    >
      {children}
      <ArrowRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
}

export function NavItem({
  href, label, active, category, count,
}: { href: string; label: string; active?: boolean; category?: CategoryColor; count?: number }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={clsx(
        "flex h-10 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium transition-colors",
        active ? "bg-nav-active-bg text-on-nav-active" : "text-secondary hover:bg-surface-2 hover:text-text",
      )}
    >
      {category && <CategoryDot category={category} />}
      <span className="flex-1 truncate">{label}</span>
      {count !== undefined && <span className={clsx("text-xs tabular-nums", active ? "text-on-nav-active" : "text-muted")}>{count}</span>}
    </Link>
  );
}

export function Breadcrumb({ items, label = "Breadcrumb" }: { items: { href?: string; label: string }[]; label?: string }) {
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap items-center gap-1.5 text-sm">
        {items.map((it, i) => {
          const last = i === items.length - 1;
          return (
            <li key={i} className="flex items-center gap-1.5">
              {it.href && !last ? (
                <Link href={it.href} className="text-muted hover:text-text">
                  {it.label}
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined} className="font-semibold text-text">
                  {it.label}
                </span>
              )}
              {!last && <span aria-hidden="true" className="text-muted">/</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function InfoCard({ children, meta }: { children: ReactNode; meta?: ReactNode }) {
  return (
    <div className="rounded-r-lg border-l-4 border-accent bg-surface p-5">
      <div className="text-base text-text">{children}</div>
      {meta && <p className="mt-2 text-xs text-muted">{meta}</p>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-border p-6">
      <Icon className="size-6 text-muted" aria-hidden="true" />
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted">{children}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Accordion({ items }: { items: { q: string; a: ReactNode }[] }) {
  return (
    <div className="divide-y divide-border rounded-lg border border-border bg-surface">
      {items.map((it) => (
        <details key={it.q} className="group px-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
            {it.q}
            <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="pb-4 text-sm text-secondary">{it.a}</div>
        </details>
      ))}
    </div>
  );
}

export function SpecTable({ rows, caption }: { rows: [string, ReactNode][]; caption: string }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k} className="odd:bg-surface even:bg-surface-2">
              <th scope="row" className="w-1/3 px-4 py-2.5 font-semibold">
                {k}
              </th>
              <td className="px-4 py-2.5 text-secondary">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SettingsRow({ label, description, control }: { label: string; description: string; control: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-semibold">{label}</p>
        <p className="text-sm text-muted">{description}</p>
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}
