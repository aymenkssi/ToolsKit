import type { Metadata } from "next";
import { Results } from "@/components/results.tsx";
import { SearchForm } from "@/components/search-form.tsx";
import { describe, readSearch, searchUrl, type Params } from "@/lib/search.ts";

type Props = { searchParams: Promise<Params> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const s = readSearch(await searchParams);
  // Endless combinations of filters are for people, not for search engines.
  const indexable = s.page === 1 && !s.contrat && !s.teletravail && !s.salaire && !s.depuis && !(s.q && s.lieu);
  return { title: describe(s), alternates: { canonical: searchUrl(s, { page: s.page }) }, robots: indexable ? undefined : { index: false, follow: true } };
}

export default async function Page({ searchParams }: Props) {
  const s = readSearch(await searchParams);
  return (
    <>
      <section className="bar"><h1>{describe(s)}</h1><SearchForm s={s} filters /></section>
      <Results s={s} />
    </>
  );
}
