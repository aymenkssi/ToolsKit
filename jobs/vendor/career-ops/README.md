# Code repris de career-ops

Source : https://github.com/career-ops-hq/career-ops, commit `c30082e` (30/12/2026), licence MIT (voir `LICENSE`).

- `providers/*.mjs` et `lib/*.mjs` sont copiés **sans modification**, sauf deux fichiers.
- `providers/_http.mjs` est **réécrit** : même interface, mais le robot s'identifie toujours honnêtement
  (pas d'imitation de navigateur).
- `providers/_html-to-text.mjs` : `htmlToText` garde les paragraphes et les listes.

La liste `../../data/boards.fr.json` vient du registre d'employeurs du même projet (dossier `employers/`),
sous licence CC BY 4.0 : *Employer registry by the career-ops contributors, CC BY 4.0,
https://github.com/career-ops-hq/career-ops*. Cette mention doit rester visible sur le site (page « À propos »).
Les notices des listes tierces du registre sont dans `THIRD_PARTY_NOTICES.md`.

Pour ajouter un connecteur : copier `providers/<nom>.mjs` depuis career-ops, avec les fichiers qu'il importe,
puis l'ajouter à `collector/sources.ts`.
