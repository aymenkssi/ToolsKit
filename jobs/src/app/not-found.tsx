import Link from "next/link";
import { SearchForm } from "@/components/search-form.tsx";

export default function NotFound() {
  return (
    <section className="bar">
      <h1>Cette page n&apos;existe pas</h1>
      <p>Si vous cherchiez une offre, elle a sans doute été pourvue ou retirée depuis plus d&apos;un mois. <Link href="/offres">Voir les offres en cours</Link></p>
      <SearchForm />
    </section>
  );
}
