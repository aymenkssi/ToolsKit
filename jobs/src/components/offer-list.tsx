import Link from "next/link";
import { CONTRACTS } from "@/lib/contract.ts";
import { placeLabel, type Place } from "@/lib/geo.ts";
import type { Card } from "@/lib/offer.ts";
import { offerPath, salaryLabel, when, WORKPLACE } from "@/lib/show.ts";

/** The town-entry sign: where the job is, first thing seen. */
export function PlaceSign({ places, remote }: { places: Place[]; remote?: string }) {
  const [first, ...rest] = places;
  const name = first ? (first.city ?? first.dept ?? first.region) : remote === "remote" ? "Télétravail" : "France";
  return (
    <p className="sign">
      <span>{name}</span>
      {rest.length > 0 && <small title={places.map(placeLabel).join(", ")}>et {rest.length} {rest.length > 1 ? "autres villes" : "autre ville"}</small>}
    </p>
  );
}

export function facts(o: Card): string[] {
  return [
    o.contract && CONTRACTS[o.contract],
    o.partTime && "Temps partiel",
    o.remote && o.remote !== "onsite" && WORKPLACE[o.remote],
    salaryLabel(o),
  ].filter((x): x is string => !!x);
}

export function OfferList({ items, level = 2 }: { items: Card[]; level?: 2 | 3 }) {
  const H = `h${level}` as const;
  return (
    <ul className="offers">
      {items.map((o) => (
        <li key={o._id}>
          <PlaceSign places={o.places} remote={o.remote} />
          <div>
            <H><Link href={offerPath(o)} prefetch={false}>{o.title}</Link></H>
            <p className="who">{o.company}</p>
            {facts(o).length > 0 && <ul className="facts">{facts(o).map((f) => <li key={f}>{f}</li>)}</ul>}
            <p className="when">{when(o)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
