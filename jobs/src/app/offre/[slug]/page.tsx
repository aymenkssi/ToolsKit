import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { facts, PlaceSign } from "@/components/offer-list.tsx";
import type { Offer } from "@/lib/offer.ts";
import { placeLabel } from "@/lib/geo.ts";
import { getOffer, searchUrl } from "@/lib/search.ts";
import { blocks, offerId, offerPath, when } from "@/lib/show.ts";

type Props = { params: Promise<{ slug: string }> };
const load = cache(getOffer);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const o = await load(offerId((await params).slug));
  if (!o) return {};
  const where = o.places.map(placeLabel).slice(0, 2).join(", ") || "France";
  return {
    title: `${o.title}, ${o.company} (${where})`,
    description: o.description.replace(/\s+/g, " ").slice(0, 155) || `${o.company} recrute : ${o.title}, ${where}.`,
    alternates: { canonical: offerPath(o) },
    robots: o.live && o.description ? undefined : { index: false, follow: true },
  };
}

const TYPE = { cdi: "FULL_TIME", cdd: "TEMPORARY", interim: "TEMPORARY", alternance: "OTHER", stage: "INTERN", freelance: "CONTRACTOR" } as const;

/** schema.org data for search engines, only when we truly know the date and the text. */
function jobPosting(o: Offer) {
  const places = o.places.length ? o.places : [{}];
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: o.title,
    description: blocks(o.description).map((b) => (b.kind === "ul" ? b.items.map(esc).join("<br>") : esc(b.text))).map((t) => `<p>${t}</p>`).join(""),
    datePosted: o.postedAt.toISOString().slice(0, 10),
    hiringOrganization: { "@type": "Organization", name: o.company },
    identifier: { "@type": "PropertyValue", name: o.company, value: o.sourceId ?? o._id },
    directApply: false,
    jobLocation: places.map((p) => ({ "@type": "Place", address: { "@type": "PostalAddress", addressCountry: "FR", ...(p.city ? { addressLocality: p.city } : {}), ...(p.region ? { addressRegion: p.region } : {}) } })),
    ...(o.remote === "remote" ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: "France" } } : {}),
    ...(o.partTime ? { employmentType: "PART_TIME" } : o.contract ? { employmentType: TYPE[o.contract] } : {}),
    ...(o.salary ? { baseSalary: { "@type": "MonetaryAmount", currency: o.salary.currency, value: { "@type": "QuantitativeValue", minValue: o.salary.min ?? o.salary.max, maxValue: o.salary.max ?? o.salary.min, unitText: "YEAR" } } } : {}),
  };
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const o = await load(offerId(slug));
  if (!o) notFound();
  if (offerPath(o) !== `/offre/${slug}`) permanentRedirect(offerPath(o));
  const city = o.places[0]?.city ?? o.places[0]?.region ?? "";
  const host = new URL(o.url).hostname.replace(/^www\./, "");
  const list = facts(o);
  const apply = o.closedAt ? null : <a className="apply" href={o.url} target="_blank" rel="noopener nofollow">Postuler sur {host}</a>;
  return (
    <article className="offer">
      <header>
        <PlaceSign places={o.places} remote={o.remote} />
        <h1>{o.title}</h1>
        <p className="who">{o.company}</p>
        {o.places.length > 1 && <p>{o.places.map(placeLabel).join(", ")}</p>}
        {list.length > 0 && <ul className="facts">{list.map((f) => <li key={f}>{f}</li>)}</ul>}
        <p className="when">{when(o)}</p>
        {o.closedAt ? <p className="closed">Cette offre n&apos;est plus publiée par l&apos;employeur.</p> : apply}
      </header>
      <div className="text">
        {o.description ? blocks(o.description).map((b, i) =>
          b.kind === "ul" ? <ul key={i}>{b.items.map((t, j) => <li key={j}>{t}</li>)}</ul> : b.kind === "h" ? <h2 key={i}>{b.text}</h2> : <p key={i}>{b.text}</p>,
        ) : !o.closedAt && <p>Le descriptif du poste se trouve sur le site de l&apos;employeur.</p>}
      </div>
      {o.description.length > 1500 && apply}
      <p><Link href={searchUrl({ q: o.company, lieu: "", teletravail: false, page: 1 })}>Autres offres chez {o.company}</Link></p>
      {city && <p><Link href={searchUrl({ q: "", lieu: city, teletravail: false, page: 1 })}>Autres offres à {city}</Link></p>}
      {o.live && o.dated && o.description.length > 200 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jobPosting(o)).replace(/</g, "\\u003c") }} />}
    </article>
  );
}
