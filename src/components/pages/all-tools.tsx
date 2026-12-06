"use client";

import Link from "@/components/ui/link";
import { SearchX } from "lucide-react";
import { useState } from "react";
import { CategoryDot, EmptyState, ToolCard } from "@/components/ui/display";
import { Field, Input } from "@/components/ui/forms";
import { activeCategories, toolHref, toolsIn } from "@/lib/registry";
import { searchTools } from "@/lib/search";

export function AllTools() {
  const [q, setQ] = useState("");
  const hits = q.trim() ? searchTools(q, 100) : null;
  return (
    <div className="flex flex-col gap-8">
      <div className="max-w-md">
        <Field label="Filter tools" hideLabel>
          {({ id }) => <Input id={id} type="search" placeholder="Filter by name or task, e.g. shrink" value={q} onChange={(e) => setQ(e.target.value)} />}
        </Field>
      </div>
      {hits ? (
        hits.length ? (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Matching tools">
            {hits.map((t) => (
              <li key={t.slug}><ToolCard href={toolHref(t.slug)} name={t.name} description={t.short} category={t.category} /></li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={SearchX} title={`Nothing matches “${q}”`}>
            Try a shorter word, or <Link href="/contact/" className="font-semibold text-accent underline">ask for a tool</Link>.
          </EmptyState>
        )
      ) : (
        activeCategories().map((c) => (
          <section key={c.slug} aria-labelledby={`cat-${c.slug}`}>
            <h2 id={`cat-${c.slug}`} className="mb-3 flex items-center gap-2 text-lg">
              <CategoryDot category={c.slug} /> {c.title}
            </h2>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {toolsIn(c.slug).map((t) => (
                <li key={t.slug}><ToolCard compact href={toolHref(t.slug)} name={t.name} description={t.short} /></li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
