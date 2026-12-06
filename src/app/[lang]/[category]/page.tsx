import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/components/ui/link";
import { ToolCard } from "@/components/ui/display";
import { activeCategories, categoryHref, getCategory, toolHref, toolsIn } from "@/lib/registry";
import { alternates, getT } from "@/lib/i18n/server";
import { trCat, trTool } from "@/lib/i18n";

export function generateStaticParams() {
  return activeCategories().map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/[category]">): Promise<Metadata> {
  const c = getCategory((await params).category);
  const tr = await getT();
  return c ? { title: tr(c.title), description: tr(c.description), alternates: await alternates(categoryHref(c.slug)) } : {};
}

export default async function CategoryPage({ params }: PageProps<"/[lang]/[category]">) {
  const tr = await getT();
  const found = getCategory((await params).category);
  if (!found) notFound();
  const cat = trCat(tr, found);
  const tools = toolsIn(cat.slug).map((t) => trTool(tr, t));
  if (!tools.length) notFound();
  const featured = tools.filter((t) => t.featured).slice(0, 3);
  return (
    <div className="flex flex-col gap-10">
      <header>
        <h1 className="text-2xl">{cat.title}</h1>
        <p className="mt-2 max-w-2xl text-secondary">{cat.description}</p>
        <p className="mt-2 text-sm text-muted">{tr(tools.length === 1 ? "{n} tool" : "{n} tools", { n: tools.length })}</p>
      </header>

      {featured.length > 0 && tools.length > 3 && (
        <section aria-labelledby="top">
          <h2 id="top" className="mb-3 text-xl">{tr("Most used")}</h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {featured.map((t) => (
              <li key={t.slug}><ToolCard href={toolHref(t.slug)} name={t.name} description={t.short} category={t.category} /></li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="all">
        <h2 id="all" className="mb-3 text-xl">{tr("All {name} tools", { name: cat.name })}</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((t) => (
            <li key={t.slug}><ToolCard href={toolHref(t.slug)} name={t.name} description={t.short} /></li>
          ))}
        </ul>
      </section>

      <p className="text-sm text-muted">
        {tr("Missing something?")}{" "}<Link href="/contact/" className="font-semibold text-accent underline">{tr("Ask for a tool")}</Link>.
      </p>
    </div>
  );
}
