import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LinkButton } from "@/components/ui/button";
import { Accordion, InfoCard, SpecTable, ToolCard } from "@/components/ui/display";
import { ToolActions } from "@/components/pages/tool-actions";
import { ContinueIn } from "@/components/pages/continue-in";
import { Workbench } from "@/tools";
import { TOOLS, categoryHref, getCategory, getTool, toolHref } from "@/lib/registry";
import { alternates, getLocale, getT } from "@/lib/i18n/server";
import { intlLocale, trCat, trTool } from "@/lib/i18n";

export function generateStaticParams() {
  return TOOLS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/tools/[slug]">): Promise<Metadata> {
  const t = getTool((await params).slug);
  const tr = await getT();
  return t ? { title: tr(t.name), description: tr(t.short), alternates: await alternates(toolHref(t.slug)) } : {};
}

export default async function ToolPage({ params }: PageProps<"/[lang]/tools/[slug]">) {
  const tr = await getT();
  const locale = await getLocale();
  const found = getTool((await params).slug);
  if (!found) notFound();
  const tool = trTool(tr, found);
  const cat = trCat(tr, getCategory(tool.category)!);
  const related = tool.related.map(getTool).filter((t) => !!t).map((t) => trTool(tr, t));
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

      <section aria-label={tr("{name} workspace", { name: tool.name })} className="rounded-xl border border-border bg-surface p-4 sm:p-6">
        <Workbench slug={tool.slug} />
        <ContinueIn slug={tool.slug} targets={tool.continueIn} />
      </section>

      <InfoCard meta={tr("Updated {date} · runs in your browser", { date: new Date(tool.updatedAt).toLocaleDateString(intlLocale(locale), { day: "numeric", month: "long", year: "numeric" }) })}>
        {tool.about}
      </InfoCard>

      <section aria-labelledby="how" className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div>
          <h2 id="how" className="mb-3 text-xl">{tr("How to use it")}</h2>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-secondary marker:font-semibold marker:text-text">
            {tool.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
        <div>
          <h2 className="mb-3 text-xl">{tr("Details")}</h2>
          <SpecTable caption={tr("{name} details", { name: tool.name })} rows={tool.specs} />
        </div>
      </section>

      <section aria-labelledby="faq">
        <h2 id="faq" className="mb-3 text-xl">{tr("Questions")}</h2>
        <Accordion items={tool.faq} />
      </section>

      {related.length > 0 && (
        <section aria-labelledby="related">
          <h2 id="related" className="mb-3 text-xl">{tr("Related tools")}</h2>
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
