import { SearchX } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { ToolCard } from "@/components/ui/display";
import { suggestedTools } from "@/lib/search";
import { toolHref } from "@/lib/registry";

export default function NotFound() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col items-start gap-3">
        <SearchX className="size-8 text-muted" aria-hidden="true" />
        <h1 className="text-2xl">This page doesn&apos;t exist</h1>
        <p className="text-secondary">The link may be old, or the tool may have moved. Press ⌘K or Ctrl K to search, or start from one of these.</p>
        <div className="flex gap-2">
          <LinkButton href="/" variant="primary">Go home</LinkButton>
          <LinkButton href="/all-tools/" variant="secondary">See all tools</LinkButton>
        </div>
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {suggestedTools(3).map((t) => (
          <li key={t.slug}><ToolCard href={toolHref(t.slug)} name={t.name} description={t.short} category={t.category} /></li>
        ))}
      </ul>
    </div>
  );
}
