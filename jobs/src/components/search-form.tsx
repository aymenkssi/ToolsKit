import { CONTRACTS } from "@/lib/contract.ts";
import { DEPTS, REGIONS } from "@/lib/geo.ts";
import { SALARIES, SINCE, type Search } from "@/lib/search.ts";
import { count } from "@/lib/site.ts";

/** A plain GET form: the search works without JavaScript and its address can be shared. */
export function SearchForm({ s, filters = false }: { s?: Search; filters?: boolean }) {
  const set = !!(s?.contrat || s?.teletravail || s?.salaire || s?.depuis);
  return (
    <form action="/offres" className="search" role="search">
      <label>Métier, compétence ou entreprise<input name="q" type="search" defaultValue={s?.q} maxLength={120} autoComplete="off" /></label>
      <label>Ville, département ou région<input name="lieu" defaultValue={s?.lieu} list="lieux" maxLength={60} autoComplete="off" /></label>
      <datalist id="lieux">
        {REGIONS.map((r) => <option key={r.slug} value={r.name} />)}
        {DEPTS.map((d) => <option key={d.code} value={d.name} />)}
      </datalist>
      <button>Chercher</button>
      {filters && (
        <details open={set}>
          <summary>Filtres</summary>
          <div className="filters">
            <label>Contrat
              <select name="contrat" defaultValue={s?.contrat ?? ""}>
                <option value="">Tous</option>
                {Object.entries(CONTRACTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label>Salaire brut annuel
              <select name="salaire" defaultValue={s?.salaire ?? ""}>
                <option value="">Tous</option>
                {SALARIES.map((n) => <option key={n} value={n}>{count(n)} € ou plus</option>)}
              </select>
            </label>
            <label>Date de publication
              <select name="depuis" defaultValue={s?.depuis ?? ""}>
                <option value="">Toutes</option>
                {SINCE.map((n) => <option key={n} value={n}>{n === 1 ? "Dernières 24 heures" : `${n} derniers jours`}</option>)}
              </select>
            </label>
            <label className="check"><input type="checkbox" name="teletravail" value="1" defaultChecked={s?.teletravail} />Télétravail possible</label>
          </div>
          <p>Beaucoup d&apos;employeurs n&apos;indiquent ni le contrat ni le salaire : ces filtres masquent leurs offres.</p>
        </details>
      )}
    </form>
  );
}
