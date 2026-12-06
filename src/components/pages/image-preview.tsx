"use client";

import type { ReactNode } from "react";
import { ProgressBar } from "@/components/ui/feedback";
import { useT } from "@/lib/i18n/client";

/** A checkerboard-free preview box with a caption, used by the image tools. */
export function ImagePreview({ src, alt, caption, meta, busy }: { src: string | null; alt: string; caption: ReactNode; meta?: ReactNode; busy?: boolean }) {
  const tr = useT();
  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-border bg-surface-2">
        {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
        {src && <img src={src} alt={alt} className="max-h-full max-w-full object-contain" />}
        {busy && (
          <div className="absolute inset-x-4 bottom-4">
            <ProgressBar label={tr("Working")} />
          </div>
        )}
      </div>
      <figcaption className="flex items-center justify-between gap-2 text-sm">
        <span className="min-w-0 truncate font-semibold">{caption}</span>
        {meta && <span className="flex shrink-0 items-center gap-2 tabular-nums text-muted">{meta}</span>}
      </figcaption>
    </figure>
  );
}
