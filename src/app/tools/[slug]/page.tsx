import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LinkButton } from "@/components/ui/button";
import { Accordion, Chip, InfoCard, SpecTable, ToolCard } from "@/components/ui/display";
import { ToolActions } from "@/components/pages/tool-actions";
import { Workbench } from "@/tools";
import { TOOLS, categoryHref, getCategory, getTool, toolHref } from "@/lib/registry";

export function generateStaticParams() {
  return TOOLS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/tools/[slug]">): Promise<Metadata> {
  const t = getTool((await params).slug);
  return t ? { title: t.name, description: t.short } : {};
}

export default async function ToolPage({ params }: PageProps<"/tools/[slug]">) {
  const tool = getTool((await params).slug);
  if (!tool) notFound();
  const cat = getCategory(tool.category)!;
  const related = tool.related.map(getTool).filter((t) => !!t);
  return (
    <article className="flex flex-col gap-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl break-words">{tool.name}</h1>
          <p className="mt-2 text-secondary">{tool.short}</p>
        </div>
        <div className="flex items-center gap-2">
          <ToolActions slug={tool.slug} />
          <LinkButton href={categoryHref(cat.slug)} variant="ghost" size="sm">
            {cat.title}
          </LinkButton>
        </div>
      </header>

      <section aria-label={`${tool.name} workspace`} className="rounded-xl border border-border bg-surface p-4 sm:p-6">
        <Workbench slug={tool.slug} />
        {tool.continueIn.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <span className="text-sm font-semibold text-secondary">Next:</span>
            {tool.continueIn.map((c) => (
              <Chip key={c.slug} href={toolHref(c.slug)}>
                {c.label}
              </Chip>
            ))}
          </div>
        )}
      </section>

      <InfoCard meta={`Updated ${new Date(tool.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} · runs in your browser`}>
        {tool.about}
      </InfoCard>

      <section aria-labelledby="how" className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div>
          <h2 id="how" className="mb-3 text-xl">How to use it</h2>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-secondary marker:font-semibold marker:text-text">
            {tool.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
        <div>
          <h2 className="mb-3 text-xl">Details</h2>
          <SpecTable caption={`${tool.name} details`} rows={tool.specs} />
        </div>
      </section>

      <section aria-labelledby="faq">
        <h2 id="faq" className="mb-3 text-xl">Questions</h2>
        <Accordion items={tool.faq} />
      </section>

      {related.length > 0 && (
        <section aria-labelledby="related">
          <h2 id="related" className="mb-3 text-xl">Related tools</h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((t) => (
              <li key={t.slug}>
                <ToolCard compact href={toolHref(t.slug)} name={t.name} description={t.short} category={t.category} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
