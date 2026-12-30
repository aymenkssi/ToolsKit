import Link from "next/link";
import { MAX_PAGE, PAGE_SIZE, search, searchUrl, type Search } from "@/lib/search.ts";
import { plural } from "@/lib/site.ts";
import { OfferList } from "./offer-list.tsx";

export async function Results({ s }: { s: Search }) {
  const { total, items } = await search(s);
  const pages = Math.min(Math.ceil(total / PAGE_SIZE), MAX_PAGE);
  const filtered = s.contrat || s.teletravail || s.salaire || s.depuis;
  if (!items.length) {
    return (
      <div className="empty">
        <p>{total ? "Cette page n'existe pas." : "Aucune offre ne correspond à cette recherche."}</p>
        <ul>
          {total > 0 && <li><Link href={searchUrl(s)}>Revenir à la première page</Link></li>}
          {!total && filtered && <li><Link href={searchUrl({ q: s.q, lieu: s.lieu, teletravail: false, page: 1 })}>Retirer les filtres</Link></li>}
          {!total && s.q && s.lieu && <li><Link href={searchUrl(s, { lieu: "" })}>Chercher « {s.q} » dans toute la France</Link></li>}
          <li><Link href="/offres">Voir toutes les offres</Link></li>
        </ul>
      </div>
    );
  }
  return (
    <>
      <p className="total">{plural(total, "offre")}{s.q ? ", les titres correspondants d'abord" : ", les plus récentes d'abord"}</p>
      <OfferList items={items} />
      {pages > 1 && (
        <nav className="pages" aria-label="Pages de résultats">
          {s.page > 1 ? <Link href={searchUrl(s, { page: s.page - 1 })} rel="prev">Page précédente</Link> : <span />}
          <span>Page {s.page} sur {pages}</span>
          {s.page < pages ? <Link href={searchUrl(s, { page: s.page + 1 })} rel="next">Page suivante</Link> : <span />}
        </nav>
      )}
    </>
  );
}
