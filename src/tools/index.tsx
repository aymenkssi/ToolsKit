"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { ProgressBar } from "@/components/ui/feedback";

function Loading() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-border px-6 py-16 text-sm text-muted">
      <p>Loading the tool on your device…</p>
      <div className="w-48">
        <ProgressBar label="Loading tool" />
      </div>
    </div>
  );
}

// Each workbench is its own chunk: nav and search never load tool code.
const WORKBENCHES: Record<string, ComponentType> = {
  "merge-pdf": dynamic(() => import("./merge-pdf"), { ssr: false, loading: Loading }),
  "image-compressor": dynamic(() => import("./image-compressor"), { ssr: false, loading: Loading }),
  "json-formatter": dynamic(() => import("./json-formatter"), { ssr: false, loading: Loading }),
};

export function Workbench({ slug }: { slug: string }) {
  const W = WORKBENCHES[slug];
  if (!W) return <p className="text-sm text-muted">This tool isn&apos;t ready yet.</p>;
  return <W />;
}
