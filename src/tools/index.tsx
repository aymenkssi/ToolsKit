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
  "base64": dynamic(() => import("./base64"), { ssr: false, loading: Loading }),
  "url-encoder": dynamic(() => import("./url-encoder"), { ssr: false, loading: Loading }),
  "uuid-generator": dynamic(() => import("./uuid-generator"), { ssr: false, loading: Loading }),
  "hash-generator": dynamic(() => import("./hash-generator"), { ssr: false, loading: Loading }),
  "timestamp-converter": dynamic(() => import("./timestamp-converter"), { ssr: false, loading: Loading }),
  "json-yaml": dynamic(() => import("./json-yaml"), { ssr: false, loading: Loading }),
  "html-entities": dynamic(() => import("./html-entities"), { ssr: false, loading: Loading }),
  "number-base-converter": dynamic(() => import("./number-base-converter"), { ssr: false, loading: Loading }),
  "case-converter": dynamic(() => import("./case-converter"), { ssr: false, loading: Loading }),
  "slug-generator": dynamic(() => import("./slug-generator"), { ssr: false, loading: Loading }),
  "line-tools": dynamic(() => import("./line-tools"), { ssr: false, loading: Loading }),
  "text-diff": dynamic(() => import("./text-diff"), { ssr: false, loading: Loading }),
  "lorem-ipsum": dynamic(() => import("./lorem-ipsum"), { ssr: false, loading: Loading }),
  "color-converter": dynamic(() => import("./color-converter"), { ssr: false, loading: Loading }),
  "edit-pdf": dynamic(() => import("./edit-pdf"), { ssr: false, loading: Loading }),
  "sign-pdf": dynamic(() => import("./sign-pdf"), { ssr: false, loading: Loading }),
  "organize-pdf": dynamic(() => import("./organize-pdf"), { ssr: false, loading: Loading }),
  "rotate-pdf": dynamic(() => import("./rotate-pdf"), { ssr: false, loading: Loading }),
  "delete-pdf-pages": dynamic(() => import("./delete-pdf-pages"), { ssr: false, loading: Loading }),
  "pdf-to-jpg": dynamic(() => import("./pdf-to-jpg"), { ssr: false, loading: Loading }),
  "jpg-to-pdf": dynamic(() => import("./jpg-to-pdf"), { ssr: false, loading: Loading }),
  "add-page-numbers": dynamic(() => import("./add-page-numbers"), { ssr: false, loading: Loading }),
  "watermark-pdf": dynamic(() => import("./watermark-pdf"), { ssr: false, loading: Loading }),
  "pdf-to-text": dynamic(() => import("./pdf-to-text"), { ssr: false, loading: Loading }),
  "crop-image": dynamic(() => import("./crop-image"), { ssr: false, loading: Loading }),
  "rotate-image": dynamic(() => import("./rotate-image"), { ssr: false, loading: Loading }),
  "protect-pdf": dynamic(() => import("./protect-pdf"), { ssr: false, loading: Loading }),
  "unlock-pdf": dynamic(() => import("./unlock-pdf"), { ssr: false, loading: Loading }),
  "ocr-pdf": dynamic(() => import("./ocr-pdf"), { ssr: false, loading: Loading }),
  "image-to-text": dynamic(() => import("./image-to-text"), { ssr: false, loading: Loading }),
  "word-to-pdf": dynamic(() => import("./word-to-pdf"), { ssr: false, loading: Loading }),
  "excel-to-pdf": dynamic(() => import("./excel-to-pdf"), { ssr: false, loading: Loading }),
  "compress-video": dynamic(() => import("./compress-video"), { ssr: false, loading: Loading }),
  "trim-video": dynamic(() => import("./trim-video"), { ssr: false, loading: Loading }),
  "video-editor": dynamic(() => import("./video-editor"), { ssr: false, loading: Loading }),
  "remove-watermark": dynamic(() => import("./remove-watermark"), { ssr: false, loading: Loading }),
  "remove-video-watermark": dynamic(() => import("./remove-video-watermark"), { ssr: false, loading: Loading }),
  "video-to-gif": dynamic(() => import("./video-to-gif"), { ssr: false, loading: Loading }),
  "video-to-mp3": dynamic(() => import("./video-to-mp3"), { ssr: false, loading: Loading }),
  "audio-converter": dynamic(() => import("./audio-converter"), { ssr: false, loading: Loading }),
};

export function Workbench({ slug }: { slug: string }) {
  const tr = useT();
  const W = WORKBENCHES[slug];
  if (!W) return <p className="text-sm text-muted">{tr("This tool isn't ready yet.")}</p>;
  return <W />;
}
