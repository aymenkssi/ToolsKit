import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { site } from "@/lib/site.ts";

// Offers change several times a day and the settings are read when the server runs.
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(site.url),
    title: { default: `${site.name} : les offres d'emploi lues chez les employeurs`, template: `%s | ${site.name}` },
    description: "Des offres d'emploi en France, relevées chaque jour directement sur les pages carrières des entreprises.",
    openGraph: { type: "website", locale: "fr_FR", siteName: site.name },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <a className="skip" href="#contenu">Aller au contenu</a>
        <header className="top">
          <Link href="/" className="brand">{site.name}</Link>
          <nav aria-label="Principale"><Link href="/offres">Toutes les offres</Link><Link href="/a-propos">À propos</Link></nav>
        </header>
        <main id="contenu">{children}</main>
        <footer>
          <p>Chaque offre renvoie vers le site de l&apos;employeur : c&apos;est là que vous postulez.</p>
          <nav aria-label="Pied de page"><Link href="/a-propos">D&apos;où viennent les offres</Link><Link href="/confidentialite">Confidentialité</Link><Link href="/mentions-legales">Mentions légales</Link></nav>
        </footer>
      </body>
    </html>
  );
}
