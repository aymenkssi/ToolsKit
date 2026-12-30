import type { Metadata } from "next";
import Link from "next/link";
import { OfferList } from "@/components/offer-list.tsx";
import { SearchForm } from "@/components/search-form.tsx";
import { slugify } from "@/lib/text.ts";
import { overview } from "@/lib/search.ts";
import { count, plural } from "@/lib/site.ts";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const JOBS = ["Développeur", "Commercial", "Ingénieur", "Technicien", "Comptable", "Infirmier", "Vendeur", "Chef de projet", "Conducteur de travaux", "Data"];

export default async function Home() {
  const { total, latest, companies, byRegion } = await overview();
  return (
    <>
      <section className="hero">
        <h1>Les offres d&apos;emploi, prises à la source</h1>
        <p>{plural(total, "offre")} en France, relevées sur les pages carrières de {plural(companies, "entreprise")}.</p>
        <SearchForm />
      </section>
      <div className="home">
        <section>
          <h2>Dernières offres publiées</h2>
          {latest.length ? <OfferList items={latest} level={3} /> : <p>Aucune offre pour l&apos;instant. Le premier relevé est peut-être encore en cours.</p>}
          <p><Link href="/offres">Voir toutes les offres</Link></p>
        </section>
        <div>
          <section className="distances">
            <h2>Par région</h2>
            <ul>{byRegion.map((r) => <li key={r._id}><Link href={`/region/${slugify(r._id)}`}><span>{r._id}</span><span>{count(r.n)}</span></Link></li>)}</ul>
          </section>
          <section>
            <h2>Recherches fréquentes</h2>
            <ul className="links">{JOBS.map((j) => <li key={j}><Link href={`/offres?q=${encodeURIComponent(j)}`}>{j}</Link></li>)}</ul>
          </section>
        </div>
      </div>
    </>
  );
}
