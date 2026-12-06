"use client";

import { useLocalePush } from "@/lib/i18n/client";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { put, handoffUrl, toFiles } from "@/lib/handoff";
import { publishOutput, useOutput } from "@/lib/outbox";
import { useT } from "@/lib/i18n/client";

/** "Next:" row under a workbench. Appears once the tool has a result, and carries it over (flow F08). */
export function ContinueIn({ slug, targets }: { slug: string; targets: { slug: string; label: string }[] }) {
  const tr = useT();
  const push = useLocalePush();
  const out = useOutput(slug);
  const [going, setGoing] = useState<string | null>(null);

  // Forget the result when leaving the page.
  useEffect(() => () => publishOutput(slug, null), [slug]);

  if (!out || targets.length === 0) return null;

  async function go(to: string) {
    if (!out) return;
    setGoing(to);
    const id = await put(slug, to, { files: out.files ? toFiles(out.files) : undefined, text: out.text });
    push(handoffUrl(to, id));
  }

  return (
    <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border pt-4">
      <span className="text-sm font-semibold text-secondary">{tr("Next, with this result:")}</span>
      {targets.map((t) => (
        <button
          key={t.slug}
          type="button"
          disabled={going !== null}
          onClick={() => go(t.slug)}
          className="inline-flex h-7 items-center gap-1 rounded-pill border border-border bg-surface px-3 text-sm font-medium text-text transition-colors hover:border-border-strong disabled:opacity-60"
        >
          {tr(t.label)}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
