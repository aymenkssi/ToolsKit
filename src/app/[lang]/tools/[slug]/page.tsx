import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LinkButton } from "@/components/ui/button";
import { Accordion, InfoCard, SpecTable, ToolCard } from "@/components/ui/display";
import { ToolActions } from "@/components/pages/tool-actions";
import { ContinueIn } from "@/components/pages/continue-in";
import { Workbench } from "@/tools";
import { PRIVACY_FAQ, TOOLS, categoryHref, getCategory, getTool, toolHref } from "@/lib/registry";
import { getLocale, getT } from "@/lib/i18n/server";
import { JsonLd, absolute, breadcrumbLd, pageMeta } from "@/lib/seo";
import { intlLocale, trCat, trTool } from "@/lib/i18n";

export function generateStaticParams() {
  return TOOLS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/tools/[slug]">): Promise<Metadata> {
  const t = getTool((await params).slug);
  const tr = await getT();
  if (!t) return { robots: { index: false } };
  return pageMeta({
    title: t.seo ? tr(t.seo.title) : tr("{name} online, free and private", { name: tr(t.name) }),
    description: t.seo
      ? tr(t.seo.description)
      : tr("{short} Free, no sign-up, and it runs in your browser: nothing is uploaded.", { short: tr(t.short) }),
    path: toolHref(t.slug),
  });
}

export default async function ToolPage({ params }: PageProps<"/[lang]/tools/[slug]">) {
  const tr = await getT();
  const locale = await getLocale();
  const found = getTool((await params).slug);
  if (!found) notFound();
  const translated = trTool(tr, found);
  // The privacy answer names the tool, so it reads as this page's own answer rather than the same block on every page.
  const tool = {
    ...translated,
    faq: translated.faq.map((f) =>
      f.q === tr(PRIVACY_FAQ.q)
        ? { q: f.q, a: tr("No. The {name} tool runs inside your browser tab: the page makes no network request with your data, and you can check that yourself in your browser's developer tools.", { name: translated.name }) }
        : f,
    ),
  };
  const cat = trCat(tr, getCategory(tool.category)!);
  const related = tool.related.map(getTool).filter((t) => !!t).map((t) => trTool(tr, t));
  const url = absolute(toolHref(tool.slug), locale);
  const jsonLd = [
    {
      "@type": "WebApplication",
      "@id": `${url}#app`,
      name: tool.name,
      description: tool.short,
      url,
      inLanguage: locale,
      applicationCategory: tool.category === "developer" ? "DeveloperApplication" : "UtilitiesApplication",
      operatingSystem: "Any",
      browserRequirements: tr("Requires a modern web browser with JavaScript."),
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
      dateModified: tool.updatedAt,
      publisher: { "@type": "Organization", name: "Atelino", url: absolute("/", locale) },
    },
    breadcrumbLd(locale, [
      { name: "Atelino", path: "/" },
      { name: cat.title, path: categoryHref(cat.slug) },
      { name: tool.name, path: toolHref(tool.slug) },
    ]),
    {
      "@type": "FAQPage",
      mainEntity: tool.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];
  return (
    <article className="flex flex-col gap-10">
      <JsonLd data={jsonLd} />
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl break-words">
            {tool.name}
            <span className="mt-1 block text-base font-normal text-secondary">{tr("Free online and private: your files stay on your device")}</span>
          </h1>
          <p className="mt-2 text-secondary">{found.seo ? tr(found.seo.description) : tool.short}</p>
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

      {found.guide && (
        <section aria-labelledby="guide" className="flex max-w-3xl flex-col gap-5">
          <h2 id="guide" className="text-xl">{tr(found.guide.title)}</h2>
          {found.guide.sections.map((s) => (
            <div key={s.heading}>
              <h3 className="text-lg font-semibold">{tr(s.heading)}</h3>
              <p className="mt-1 text-secondary">{tr(s.text)}</p>
            </div>
          ))}
        </section>
      )}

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
