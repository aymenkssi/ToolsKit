import { FileText } from "lucide-react";
import { formatBytes } from "@/components/ui/files";

export function PdfSummary({ name, size, pages, action }: { name: string; size: number; pages: number; action?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-md border border-border bg-surface px-3 py-2">
      <FileText className="size-5 shrink-0 text-muted" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold" title={name}>{name}</p>
        <p className="text-xs text-muted">{formatBytes(size)} · {pages} page{pages === 1 ? "" : "s"}</p>
      </div>
      {action}
    </div>
  );
}
