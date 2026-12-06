import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/components/ui/link";
import { ToolCard } from "@/components/ui/display";
import { activeCategories, getCategory, toolHref, toolsIn } from "@/lib/registry";

export function generateStaticParams() {
  return activeCategories().map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/[category]">): Promise<Metadata> {
  const c = getCategory((await params).category);
  return c ? { title: c.title, description: c.description } : {};
}

export default async function CategoryPage({ params }: PageProps<"/[lang]/[category]">) {
  const cat = getCategory((await params).category);
  if (!cat) notFound();
  const tools = toolsIn(cat.slug);
  if (!tools.length) notFound();
  const featured = tools.filter((t) => t.featured).slice(0, 3);
  return (
    <div className="flex flex-col gap-10">
      <header>
        <h1 className="text-2xl">{cat.title}</h1>
        <p className="mt-2 max-w-2xl text-secondary">{cat.description}</p>
        <p className="mt-2 text-sm text-muted">{tools.length} tool{tools.length === 1 ? "" : "s"}</p>
      </header>

      {featured.length > 0 && tools.length > 3 && (
        <section aria-labelledby="top">
          <h2 id="top" className="mb-3 text-xl">Most used</h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {featured.map((t) => (
              <li key={t.slug}><ToolCard href={toolHref(t.slug)} name={t.name} description={t.short} category={t.category} /></li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="all">
        <h2 id="all" className="mb-3 text-xl">All {cat.name} tools</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((t) => (
            <li key={t.slug}><ToolCard href={toolHref(t.slug)} name={t.name} description={t.short} /></li>
          ))}
        </ul>
      </section>

      <p className="text-sm text-muted">
        Missing something? <Link href="/contact/" className="font-semibold text-accent underline">Ask for a tool</Link>.
      </p>
    </div>
  );
}
