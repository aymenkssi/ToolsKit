"use client";

import { Printer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar, StatusBar } from "@/components/ui/feedback";
import { useT } from "@/lib/i18n/client";

/**
 * A preview page in a sandboxed frame (no scripts run inside it) that the browser can
 * print. Printing to "Save as PDF" gives a PDF with real, selectable text, laid out by
 * the browser itself, with nothing sent anywhere.
 */
export function PrintFrame({ build, buildKey, title, label }: { build: (doc: Document) => Promise<void>; buildKey: string; title: string; label: string }) {
  const tr = useT();
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<{ key: string; status: "ready" | "failed" } | null>(null);
  const status = state?.key === buildKey ? state.status : "building";

  useEffect(() => {
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    let alive = true;
    // Start from an empty page each time: the frame's own blank document, emptied.
    doc.head.replaceChildren();
    doc.body.replaceChildren();
    const meta = doc.createElement("meta");
    meta.setAttribute("charset", "utf-8");
    const t = doc.createElement("title");
    t.textContent = title;
    doc.head.append(meta, t);
    build(doc).then(
      () => alive && setState({ key: buildKey, status: "ready" }),
      () => alive && setState({ key: buildKey, status: "failed" }),
    );
    return () => { alive = false; };
  }, [buildKey]); // eslint-disable-line react-hooks/exhaustive-deps -- rebuilt when the key changes

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" disabled={status !== "ready"} icon={<Printer className="size-4" aria-hidden="true" />} onClick={() => frame.current?.contentWindow?.print()}>
          {tr("Save as PDF")}
        </Button>
        <p className="text-sm text-secondary">{tr("In the window that opens, choose “Save as PDF” as the printer.")}</p>
      </div>
      {status === "building" && <ProgressBar label={tr("Laying out the pages")} />}
      {status === "failed" && <StatusBar tone="error">{tr("This file couldn't be read. It may be damaged, or not really in this format.")}</StatusBar>}
      <iframe
        ref={frame}
        title={label}
        sandbox="allow-same-origin allow-modals"
        className="h-[70vh] w-full rounded-md border border-border bg-surface-2"
      />
    </div>
  );
}
