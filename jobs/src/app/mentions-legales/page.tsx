import type { Metadata } from "next";
import { site } from "@/lib/site.ts";

export const metadata: Metadata = { title: "Mentions légales", robots: { index: false } };

export default function Page() {
  const e = process.env;
  const rows = [["Éditeur du site", e.PUBLISHER_NAME], ["Adresse", e.PUBLISHER_ADDRESS], ["Contact", e.PUBLISHER_EMAIL], ["Directeur de la publication", e.PUBLISHER_DIRECTOR || e.PUBLISHER_NAME], ["Hébergeur", e.HOST_INFO]];
  return (
    <article className="prose">
      <h1>Mentions légales</h1>
      <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || "À compléter avant la mise en ligne"}</dd></div>)}</dl>
      <h2>Contenu des offres</h2>
      <p>Les offres sont rédigées par les employeurs, qui en sont seuls responsables. {site.name} les reproduit avec un lien vers l&apos;annonce d&apos;origine. Pour signaler une offre trompeuse ou discriminatoire, écrivez au contact ci-dessus.</p>
    </article>
  );
}
