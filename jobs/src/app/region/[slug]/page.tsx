import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Results } from "@/components/results.tsx";
import { SearchForm } from "@/components/search-form.tsx";
import { regionBySlug } from "@/lib/geo.ts";
import { readSearch } from "@/lib/search.ts";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const r = regionBySlug(slug);
  return r ? { title: `Offres d'emploi en région ${r.name}`, alternates: { canonical: `/region/${slug}` } } : {};
}

export default async function Page({ params }: Props) {
  const r = regionBySlug((await params).slug);
  if (!r) notFound();
  const s = readSearch({ lieu: r.name });
  return (
    <>
      <section className="bar"><h1>Offres d&apos;emploi : {r.name}</h1><SearchForm s={s} filters /></section>
      <Results s={s} />
    </>
  );
}
