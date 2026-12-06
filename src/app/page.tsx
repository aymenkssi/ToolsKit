import { CategoryCard, ToolCard } from "@/components/ui/display";
import { LinkButton } from "@/components/ui/button";
import { HomeDrop } from "@/components/pages/home-drop";
import { Landing } from "@/components/pages/landing";
import { activeCategories, categoryHref, featuredTools, toolHref, toolsIn } from "@/lib/registry";

export default function Home() {
  return (
    <div className="flex flex-col gap-12">
      <section className="grid gap-8 xl:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-6">
          <div>
            <h1 className="text-[2.5rem] leading-[1.05] font-extrabold tracking-tight sm:text-display">
              Do the job. Skip the catch.
            </h1>
            <p className="mt-4 max-w-xl text-lg font-normal text-secondary">
              Merge PDFs, shrink photos and tidy up JSON in your browser. No account, no trial, no limits. Your files never leave this device, so there is no server bill to pass on to you.
            </p>
          </div>
          <HomeDrop />
        </div>
        <section aria-labelledby="quick">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="quick" className="text-lg">Quick start</h2>
            <LinkButton href="/all-tools/" variant="ghost" size="sm">See every tool</LinkButton>
          </div>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1">
            {featuredTools().map((t) => (
              <li key={t.slug}>
                <ToolCard href={toolHref(t.slug)} name={t.name} description={t.short} category={t.category} />
              </li>
            ))}
          </ul>
        </section>
      </section>

      <section aria-labelledby="cats">
        <h2 id="cats" className="mb-4 text-xl">Browse by category</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {activeCategories().map((c) => (
            <li key={c.slug}>
              <CategoryCard href={categoryHref(c.slug)} name={c.title} count={toolsIn(c.slug).length} description={c.description} category={c.slug} />
            </li>
          ))}
        </ul>
      </section>

      <Landing />
    </div>
  );
}
