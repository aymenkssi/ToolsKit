import type { Metadata } from "next";

export const metadata: Metadata = { title: "Confidentialité", alternates: { canonical: "/confidentialite" } };

export default function Page() {
  return (
    <article className="prose">
      <h1>Confidentialité</h1>
      <p>Ce site n&apos;a pas de compte, ne dépose aucun cookie et n&apos;utilise aucun outil de mesure d&apos;audience ni publicité.</p>
      <h2>Vos recherches</h2>
      <p>Les mots que vous cherchez servent à afficher les résultats. Le site ne les enregistre pas dans sa base. Comme sur tout site, ils font partie de l&apos;adresse de la page : l&apos;hébergeur peut les voir dans ses journaux techniques, avec votre adresse IP.</p>
      <h2>Quand vous postulez</h2>
      <p>Vous quittez ce site pour celui de l&apos;employeur, qui applique sa propre politique de confidentialité.</p>
      <h2>Personnes citées dans une offre</h2>
      <p>Une annonce peut contenir le nom ou l&apos;adresse d&apos;un recruteur, publiés par l&apos;employeur. Pour les faire retirer, écrivez à l&apos;adresse indiquée dans les <a href="/mentions-legales">mentions légales</a>.</p>
    </article>
  );
}
