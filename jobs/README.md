# Site d'offres d'emploi (première version)

Site public de recherche d'emploi en France. Un collecteur lit les pages carrières des entreprises
(et France Travail si vous avez un accès), range les offres dans MongoDB, et le site permet de les chercher.
Pas de compte, pas de CV, pas de cookie.

Ce dossier est une application indépendante d'Atelino : il peut être déplacé tel quel dans son propre dépôt.

## Lancer en local

Il faut Node 22.18 ou plus et un MongoDB.

```bash
npm ci
```

```bash
MONGODB_URI=mongodb://127.0.0.1:27017 npm run collect
```

```bash
MONGODB_URI=mongodb://127.0.0.1:27017 npm run dev
```

Tests : `npm test` (ajouter `TEST_MONGODB_URI=…` pour ceux qui écrivent dans une base).

## Mettre en ligne

Même principe que `DEPLOIEMENT.md` à la racine : Docker derrière le Traefik existant.

1. Faire pointer le domaine vers le serveur.
2. `cp .env.example .env`, puis remplir le domaine, le mot de passe de la base et les mentions légales.
3. `docker compose up -d --build`. Le premier relevé démarre seul ; le suivre avec `docker compose logs -f collector`.

## Où changer quoi

| Pour… | Fichier |
|---|---|
| ajouter ou retirer un employeur | `data/boards.fr.json` |
| ajouter un type de site carrières | `vendor/career-ops/README.md`, puis `collector/sources.ts` |
| reconnaître un lieu | `src/lib/geo.ts` |
| reconnaître un contrat | `src/lib/contract.ts` |
| synonymes de recherche | `src/lib/text.ts` |
| couleurs et mise en page | `src/app/globals.css` |

## Règles de collecte

- Seules des listes d'offres publiques, sans connexion. Le robot s'identifie (`OffresBot`) et espace ses requêtes.
- Une offre absente d'une liste **lue en entier** est fermée ; si la lecture échoue ou est incomplète, rien n'est fermé.
- Une offre fermée reste 30 jours avec la mention « n'est plus publiée », puis elle est supprimée.
- Contrat, salaire et télétravail ne sont affichés que si la source les donne.

## Licences

Voir `vendor/career-ops/README.md`. Les crédits de la page « À propos » (CC BY 4.0) doivent rester en ligne.
