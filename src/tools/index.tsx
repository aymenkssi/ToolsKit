"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { ProgressBar } from "@/components/ui/feedback";
import { useT } from "@/lib/i18n/client";

function Loading() {
  const tr = useT();
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-border px-6 py-16 text-sm text-muted">
      <p>{tr("Loading the tool on your device…")}</p>
      <div className="w-48">
        <ProgressBar label={tr("Loading tool")} />
      </div>
    </div>
  );
}

// Each workbench is its own chunk: nav and search never load tool code.
const WORKBENCHES: Record<string, ComponentType> = {
  "merge-pdf": dynamic(() => import("./merge-pdf"), { ssr: false, loading: Loading }),
  "image-compressor": dynamic(() => import("./image-compressor"), { ssr: false, loading: Loading }),
  "json-formatter": dynamic(() => import("./json-formatter"), { ssr: false, loading: Loading }),
  "compress-pdf": dynamic(() => import("./compress-pdf"), { ssr: false, loading: Loading }),
  "split-pdf": dynamic(() => import("./split-pdf"), { ssr: false, loading: Loading }),
  "image-converter": dynamic(() => import("./image-converter"), { ssr: false, loading: Loading }),
  "image-resizer": dynamic(() => import("./image-resizer"), { ssr: false, loading: Loading }),
  "remove-metadata": dynamic(() => import("./remove-metadata"), { ssr: false, loading: Loading }),
  "csv-json": dynamic(() => import("./csv-json"), { ssr: false, loading: Loading }),
  "jwt-decoder": dynamic(() => import("./jwt-decoder"), { ssr: false, loading: Loading }),
  "regex-tester": dynamic(() => import("./regex-tester"), { ssr: false, loading: Loading }),
  "word-counter": dynamic(() => import("./word-counter"), { ssr: false, loading: Loading }),
  "password-generator": dynamic(() => import("./password-generator"), { ssr: false, loading: Loading }),
  "qr-code": dynamic(() => import("./qr-code"), { ssr: false, loading: Loading }),
};

export function Workbench({ slug }: { slug: string }) {
  const tr = useT();
  const W = WORKBENCHES[slug];
  if (!W) return <p className="text-sm text-muted">{tr("This tool isn't ready yet.")}</p>;
  return <W />;
}
