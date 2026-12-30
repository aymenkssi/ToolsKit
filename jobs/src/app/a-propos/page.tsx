import type { Metadata } from "next";
import { site } from "@/lib/site.ts";

export const metadata: Metadata = { title: "D'où viennent les offres", alternates: { canonical: "/a-propos" } };

export default function Page() {
  const ft = !!process.env.FRANCE_TRAVAIL_CLIENT_ID;
  return (
    <article className="prose">
      <h1>D&apos;où viennent les offres</h1>
      <p>{site.name} lit plusieurs fois par jour les listes d&apos;offres que les entreprises publient sur leurs propres pages carrières{ft && ", ainsi que celles de France Travail"}. Une offre retirée par l&apos;employeur disparaît d&apos;ici au relevé suivant.</p>
      <p>Pour postuler, vous êtes envoyé sur le site de l&apos;employeur. {site.name} ne reçoit ni votre CV ni votre candidature.</p>
      <h2>Ce que nous affichons, et ce que nous ne savons pas</h2>
      <p>Le contrat, le salaire et le télétravail n&apos;apparaissent que si l&apos;employeur les indique. Nous ne les devinons pas. En cas de doute, l&apos;annonce d&apos;origine fait foi.</p>
      <h2>Vous êtes employeur</h2>
      <p>Pour ajouter votre page carrières ou faire retirer vos offres, écrivez-nous : l&apos;adresse est dans les <a href="/mentions-legales">mentions légales</a>. Notre robot s&apos;identifie sous le nom OffresBot.</p>
      <h2>Crédits</h2>
      <ul>
        <li>Liste des pages carrières : « Employer registry by the career-ops contributors », licence <a href="https://creativecommons.org/licenses/by/4.0/deed.fr">CC BY 4.0</a>, <a href="https://github.com/career-ops-hq/career-ops">github.com/career-ops-hq/career-ops</a>. Nous n&apos;en avons gardé que les employeurs qui recrutent en France.</li>
        <li>Une partie de cette liste vient de ATS Company Directory (LastRound AI), ATS Career Page URLs (Latmay) et ats-scrapers (Kalil Bouzigues).</li>
        <li>Lecture des pages carrières : code de career-ops, licence MIT. Ce site est indépendant de ce projet.</li>
        <li>Communes et départements : <a href="https://geo.api.gouv.fr">geo.api.gouv.fr</a>, Licence Ouverte.</li>
      </ul>
    </article>
  );
}
