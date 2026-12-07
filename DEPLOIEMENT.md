# Manuel de déploiement : Atelino sur votre VPS

Ce manuel met **atelino.fr** en ligne sur le même serveur et de la même façon que Waselni : des conteneurs Docker, derrière le Traefik qui tourne déjà sur le serveur.

Durée : environ 30 minutes, plus le temps que le DNS se propage.

```
Internet ──443──▶ Traefik (déjà en place, réseau Docker « web »)
                     │  certificat Let's Encrypt, www.atelino.fr → atelino.fr
                     ▼
               atelino-app  (Next.js, port 3000, pas exposé à l'extérieur)
                     │  réseau privé « internal »
                     ▼
             atelino-mongodb (MongoDB 7, volume atelino_mongo)
```

Atelino n'ouvre aucun port sur le serveur : seul Traefik reçoit le trafic. Sa base MongoDB est séparée de celle de Waselni.

Les commandes sont à taper **sur le serveur**, connecté en SSH. Remplacez seulement ce qui est écrit `EN_MAJUSCULES`.

---

## Sommaire

1. [Vérifier le serveur](#1-vérifier-le-serveur)
2. [Faire pointer le domaine](#2-faire-pointer-le-domaine)
3. [Récupérer le code](#3-récupérer-le-code)
4. [Créer le fichier de secrets `.env`](#4-créer-le-fichier-de-secrets-env)
5. [Construire et démarrer](#5-construire-et-démarrer)
6. [Vérifier que tout marche](#6-vérifier-que-tout-marche)
7. [Configurer l'envoi d'e-mails (Brevo)](#7-configurer-lenvoi-de-mails-brevo)
8. [Sauvegardes](#8-sauvegardes)
9. [Mettre à jour le site](#9-mettre-à-jour-le-site)
10. [Dépannage](#10-dépannage)
11. [Après la mise en ligne : Google et Bing](#11-après-la-mise-en-ligne--google-et-bing)
- [Annexe A : installer Docker](#annexe-a--installer-docker)
- [Annexe B : installer Traefik s'il n'existe pas](#annexe-b--installer-traefik-sil-nexiste-pas)
- [Aide-mémoire](#aide-mémoire)

---

## 1. Vérifier le serveur

```bash
ssh VOTRE_UTILISATEUR@IP_DU_SERVEUR
```

### 1.1 Docker et Docker Compose

```bash
docker --version
docker compose version
```

Il faut Docker 24 ou plus récent et Compose v2 (la commande `docker compose`, avec un espace). Si l'une des deux manque, voir l'[annexe A](#annexe-a--installer-docker).

### 1.2 Traefik et le réseau « web »

```bash
docker ps --format '{{.Names}}\t{{.Image}}\t{{.Status}}' | grep -i traefik
docker network ls | grep -w web
```

Il faut une ligne pour chaque commande : un conteneur Traefik « Up », et un réseau nommé `web`.

Vérifiez ensuite que Traefik utilise bien les mêmes noms que Waselni (`websecure` et `letsencrypt`) :

```bash
# remplacez NOM_DU_CONTENEUR_TRAEFIK par le nom affiché juste avant (souvent « traefik »)
docker inspect NOM_DU_CONTENEUR_TRAEFIK --format '{{join .Args "\n"}}' | grep -E 'entrypoints|certificatesresolvers'
```

- Si vous voyez `entrypoints.websecure` et `certificatesresolvers.letsencrypt` : c'est bon.
- Si la commande n'affiche rien, Traefik lit sans doute sa configuration dans un fichier (`traefik.yml` ou `traefik.toml`, dans le dossier de son docker-compose). Cherchez-y les mêmes mots.
- S'ils portent d'autres noms, remplacez `websecure` et `letsencrypt` dans `docker-compose.yml` à l'étape 3.
- S'il n'y a pas de Traefik du tout : [annexe B](#annexe-b--installer-traefik-sil-nexiste-pas).

### 1.3 Mémoire et disque

La construction du site demande environ 2 Go de mémoire vive. L'image fait environ 700 Mo.

```bash
free -h
df -h /
```

- Il faut au moins **3 Go libres** sur le disque.
- Si la colonne « disponible » de la mémoire est sous 2 Go, ajoutez un fichier d'échange (swap) de 2 Go. Sinon la construction risque de s'arrêter avec « Killed ».

Pour ajouter le swap (seulement si `swapon --show` n'affiche rien) :

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### 1.4 Pare-feu

Les ports 80 et 443 sont déjà ouverts pour Waselni. Atelino n'en demande aucun autre.

---

## 2. Faire pointer le domaine

Chez le registraire où vous avez acheté `atelino.fr`, dans la zone DNS :

| Type | Nom | Valeur |
| --- | --- | --- |
| A | `@` (ou vide) | `IP_DU_SERVEUR` (la même que waselni.fr) |
| A | `www` | `IP_DU_SERVEUR` |
| AAAA | `@` et `www` | l'adresse IPv6 du serveur, **seulement** s'il en a une et que Waselni l'utilise |

Supprimez les enregistrements A ou CNAME « parking » que le registraire a pu créer par défaut.

Pour trouver l'adresse du serveur :

```bash
curl -4 -s ifconfig.me; echo
```

Pour vérifier la propagation (de quelques minutes à quelques heures) :

```bash
dig +short atelino.fr
dig +short www.atelino.fr
```

Les deux doivent afficher l'IP du serveur. Let's Encrypt ne délivre le certificat qu'une fois cette étape faite.

---

## 3. Récupérer le code

Le dépôt GitHub `aymenkssi/ToolsKit` est public : aucun identifiant n'est nécessaire. Le code est sur la branche `claude/practical-brahmagupta-gnz873`. Si vous la fusionnez un jour dans `main`, utilisez `main` à la place.

```bash
sudo mkdir -p /opt/atelino
sudo chown $USER:$USER /opt/atelino
git clone -b claude/practical-brahmagupta-gnz873 https://github.com/aymenkssi/ToolsKit.git /opt/atelino
cd /opt/atelino
git log --oneline -1
```

Vous pouvez choisir un autre dossier, par exemple à côté de celui de Waselni. Toutes les commandes qui suivent se lancent depuis ce dossier.

---

## 4. Créer le fichier de secrets `.env`

Tous les mots de passe vivent dans ce fichier, sur le serveur uniquement. Il est ignoré par git et n'entre pas dans l'image Docker. Ne le copiez jamais dans le dépôt : il est public.

### 4.1 Générer les secrets

```bash
cd /opt/atelino
cp .env.example .env
chmod 600 .env
echo "ADMIN_SECRET=$(openssl rand -base64 48 | tr -d '\n')"
echo "MONGO_ROOT_PASSWORD=$(openssl rand -hex 24)"
```

Gardez les deux valeurs affichées pour l'étape suivante. Notez-les aussi dans votre gestionnaire de mots de passe.

### 4.2 Remplir le fichier

```bash
nano .env
```

| Variable | Valeur | Obligatoire |
| --- | --- | --- |
| `SITE_URL` | `https://atelino.fr` (exactement, sans `/` final) | oui |
| `ADMIN_PASSWORD` | le mot de passe de la page `/admin/`, long et connu de vous seul | oui |
| `ADMIN_SECRET` | la valeur générée en 4.1 | oui |
| `MONGO_ROOT_USER` | `atelino` | oui |
| `MONGO_ROOT_PASSWORD` | la valeur générée en 4.1 (lettres et chiffres uniquement) | oui |
| `MONGODB_URI` | **laisser vide** : `docker-compose.yml` la construit tout seul | non |
| `MONGODB_DB` | `atelino` | déjà rempli |
| `BREVO_API_KEY`, `CONTACT_TO`, `CONTACT_FROM` | laisser vide : plus simple à régler dans l'admin (étape 7) | non |
| `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION` | laisser vide (voir étape 11) | non |

Enregistrez avec `Ctrl+O` puis `Entrée`, et quittez avec `Ctrl+X`.

À savoir avant de continuer :

- **`MONGO_ROOT_PASSWORD` est fixé au premier démarrage.** MongoDB enregistre ce mot de passe quand il crée sa base, au tout premier démarrage. Le changer ensuite dans `.env` ne change rien dans la base. Choisissez-le donc maintenant (voir [10.6](#106-changer-un-mot-de-passe) pour le changer plus tard).
- **`ADMIN_SECRET` sert aussi à chiffrer la clé Brevo enregistrée dans l'admin.** Si vous le changez, vous êtes déconnecté et devez ressaisir la clé Brevo.

Vérifiez qu'aucune ligne obligatoire n'est restée vide :

```bash
grep -E '^(SITE_URL|ADMIN_PASSWORD|ADMIN_SECRET|MONGO_ROOT_USER|MONGO_ROOT_PASSWORD)=$' .env || echo "OK : tout est rempli"
```

---

## 5. Construire et démarrer

```bash
cd /opt/atelino
docker compose up -d --build
```

La première construction prend de 3 à 10 minutes selon le serveur. Ensuite :

```bash
docker compose ps
```

Les deux services doivent être `running`, puis `healthy` après environ 30 secondes :

```
NAME              STATUS
atelino-app       Up 40 seconds (healthy)
atelino-mongodb   Up 50 seconds (healthy)
```

Les journaux du site s'affichent avec la commande suivante (`Ctrl+C` pour en sortir, le site continue de tourner) :

```bash
docker compose logs -f app
```

La ligne attendue est `✓ Ready in …`.

---

## 6. Vérifier que tout marche

### 6.1 Depuis le serveur, avant même le DNS

```bash
# Le site répond-il dans son conteneur ?
docker compose exec app wget -qO- http://127.0.0.1:3000/api/admin/login/; echo
```

Réponse attendue : `{"configured":true,"signedIn":false}`. Si `configured` vaut `false`, c'est que `ADMIN_PASSWORD` ou `ADMIN_SECRET` manque dans `.env` (voir étape 4).

```bash
# Traefik transmet-il bien atelino.fr ?
curl -sk --resolve atelino.fr:443:127.0.0.1 -o /dev/null -w '%{http_code}\n' https://atelino.fr/
curl -sk --resolve atelino.fr:443:127.0.0.1 -o /dev/null -w '%{http_code}\n' https://atelino.fr/fr/
```

Les deux commandes doivent répondre `200`. Si vous obtenez `404`, Traefik ne voit pas le conteneur : voir [10.1](#101-traefik-répond-404).

### 6.2 Depuis votre navigateur, une fois le DNS propagé

| Adresse | Attendu |
| --- | --- |
| `https://atelino.fr/` | la page d'accueil, avec le cadenas |
| `http://atelino.fr/` | redirige vers `https://` (comme pour Waselni) |
| `https://www.atelino.fr/` | redirige vers `https://atelino.fr/` |
| `https://atelino.fr/fr/` | la version française |
| `https://atelino.fr/robots.txt` et `/sitemap.xml` | des adresses en `https://atelino.fr/…`, pas en `localhost` |
| `https://atelino.fr/page-inexistante/` | la page « introuvable » |

Si le cadenas manque juste après la mise en place du DNS, attendez une ou deux minutes : Traefik demande le certificat à la première visite. Voir [10.2](#102-pas-de-certificat--certificat-invalide) si le problème persiste.

### 6.3 L'admin

1. Ouvrez `https://atelino.fr/fr/admin/` et connectez-vous avec `ADMIN_PASSWORD`.
2. Plus aucun bandeau rouge « Aucune base de données n'est configurée » ne doit s'afficher. S'il apparaît, voir [10.4](#104-ladmin-dit-aucune-base-de-données).
3. Dans l'onglet **Sécurité**, tout doit être coché, en particulier « Cookie HTTPS uniquement ».
4. Dans l'onglet **Statistiques**, ouvrez le site dans un autre onglet, puis rechargez : le compteur de pages vues augmente.

---

## 7. Configurer l'envoi de mails (Brevo)

Le formulaire de contact envoie les messages par Brevo. Tant que ce n'est pas configuré, le formulaire affiche « Le formulaire de contact n'est pas encore configuré ».

1. Dans Brevo, faites authentifier le domaine `atelino.fr` (Expéditeurs, domaines et IP dédiées, puis Domaines). Brevo vous donne des enregistrements DNS (TXT pour SPF et DKIM, et DMARC) à ajouter chez votre registraire. Le détail est dans `replica/deploy.md`, section « Email DNS ».
2. Créez une **clé API** dans Brevo : SMTP et API, puis l'onglet **Clés API et MCP**, puis « Générer une nouvelle clé API ». Elle commence par `xkeysib-`.
   - Ne prenez **pas** la clé de l'onglet SMTP (elle commence par `xsmtpsib-`) : le site passe par l'API de Brevo, pas par SMTP. Le serveur `smtp-relay.brevo.com`, le port 587 et l'identifiant SMTP ne servent pas. L'admin refuse une clé SMTP.
   - Si le blocage des IP non autorisées est activé dans Brevo (Sécurité, puis IP autorisées), ajoutez l'adresse IP publique du VPS (`curl -4 ifconfig.me` sur le serveur), ou désactivez ce blocage. Sinon Brevo refuse les envois et l'e-mail de test l'indique.
3. Dans `https://atelino.fr/fr/admin/`, onglet **E-mails**, renseignez :
   - **Clé API Brevo** : la clé. Elle est enregistrée chiffrée et ne s'affiche plus jamais.
   - **Envoyer les messages à** : votre adresse.
   - **Expéditeur** : par exemple `Atelino <contact@atelino.fr>`, une adresse du domaine authentifié.
4. Cliquez sur **Enregistrer**, puis sur **Envoyer un e-mail de test**, et vérifiez votre boîte de réception.

---

## 8. Sauvegardes

La base contient peu de choses (les réglages de l'admin et les compteurs), mais une sauvegarde évite de tout ressaisir.

### 8.1 Sauvegarde manuelle

```bash
cd /opt/atelino
./scripts/backup-mongo.sh
```

Le script écrit dans `backups/` un fichier daté et garde les 14 plus récents.

### 8.2 Sauvegarde automatique chaque nuit

```bash
crontab -e
```

Ajoutez cette ligne (sauvegarde à 3 h 17 chaque nuit) :

```
17 3 * * * cd /opt/atelino && ./scripts/backup-mongo.sh >> backups/backup.log 2>&1
```

Votre utilisateur doit pouvoir lancer `docker` sans `sudo` (groupe `docker`). Sinon, mettez la ligne dans `sudo crontab -e`.

Une sauvegarde qui reste sur le même serveur ne protège pas d'une panne du serveur. Copiez de temps en temps `backups/` ailleurs, par exemple depuis votre ordinateur :

```bash
scp VOTRE_UTILISATEUR@IP_DU_SERVEUR:/opt/atelino/backups/atelino-*.gz .
```

### 8.3 Restaurer une sauvegarde

```bash
cd /opt/atelino
docker exec -i atelino-mongodb sh -c \
  'mongorestore --quiet --uri "mongodb://$MONGO_INITDB_ROOT_USERNAME:$MONGO_INITDB_ROOT_PASSWORD@localhost:27017/?authSource=admin" --archive --gzip --drop' \
  < backups/NOM_DU_FICHIER.gz
docker compose restart app
```

`--drop` remplace les données actuelles par celles de la sauvegarde.

---

## 9. Mettre à jour le site

Quand une nouvelle version est poussée sur GitHub :

```bash
cd /opt/atelino
git pull
docker compose up -d --build app
```

Seul le conteneur du site est reconstruit, sans toucher à la base. Le site est coupé quelques secondes, le temps de remplacer le conteneur.

### Revenir à la version précédente

```bash
cd /opt/atelino
git log --oneline -5                      # repérez la version qui marchait
git checkout IDENTIFIANT_DE_LA_VERSION
docker compose up -d --build app
```

Pour revenir ensuite à la dernière version : `git checkout claude/practical-brahmagupta-gnz873 && git pull`, puis la même reconstruction.

### Faire de la place après chaque mise à jour

Chaque construction laisse sur le disque un cache et l'ancienne image (plusieurs centaines de Mo). Après une mise à jour qui marche :

```bash
docker builder prune -af
docker image prune -f
```

Ces deux commandes ne touchent ni aux conteneurs en marche ni aux données (volumes) d'Atelino et de Waselni.

### Pays des visiteurs (statistiques)

L'onglet Statistiques de l'admin indique le pays des visiteurs. Il est déduit de l'adresse IP transmise par Traefik (en-tête `X-Forwarded-For`), grâce à la base gratuite DB-IP fournie avec le site : rien n'est envoyé à un service extérieur, et seul le code du pays est enregistré, jamais l'adresse.

- Si la quasi-totalité des visites apparaît en « Inconnu », Traefik ne transmet pas la vraie adresse du visiteur (par exemple s'il est lui-même derrière un autre proxy). Avec Cloudflare devant le site, c'est son en-tête `CF-IPCountry` qui est utilisé.
- La base DB-IP est mise à jour chaque mois. Pour en profiter, de temps en temps, sur votre ordinateur : `npm update @ip-location-db/dbip-country-mmdb`, puis poussez et mettez le site à jour comme ci-dessus.

---

## 10. Dépannage

Commencez toujours par les journaux :

```bash
cd /opt/atelino
docker compose ps
docker compose logs --tail=100 app
docker compose logs --tail=50 mongodb
docker logs --tail=100 NOM_DU_CONTENEUR_TRAEFIK 2>&1 | grep -i atelino
```

### 10.1 Traefik répond 404

Traefik ne voit pas le conteneur `atelino-app`. Vérifiez qu'il est bien sur le réseau `web` :

```bash
docker inspect atelino-app --format '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}'
```

La réponse doit contenir `web` (et un réseau `…_internal`). Si ce n'est pas le cas :

- vérifiez que le réseau s'appelle bien `web` (étape 1.2) ;
- vérifiez que les noms `websecure` et `letsencrypt` correspondent à ceux de votre Traefik ;
- après une correction, lancez `docker compose up -d`.

Si le conteneur n'est pas `healthy`, Traefik peut aussi l'ignorer : voir 10.3.

### 10.2 Pas de certificat / certificat invalide

- Vérifiez d'abord que `dig +short atelino.fr` donne bien l'IP du serveur.
- Les journaux de Traefik indiquent l'erreur de Let's Encrypt (`grep -i acme`).
- Les causes les plus fréquentes :
  - le DNS n'est pas encore propagé ;
  - un enregistrement AAAA pointe vers une mauvaise adresse IPv6 ;
  - trop de demandes en peu de temps (Let's Encrypt bloque alors une heure).

### 10.3 La construction s'arrête avec « Killed » ou « exit code 137 »

Le serveur manque de mémoire pendant `npm run build`. Ajoutez du swap (étape 1.3), puis relancez `docker compose up -d --build`.

### 10.4 L'admin dit « Aucune base de données »

Le site n'arrive pas à joindre MongoDB :

```bash
docker compose logs --tail=50 app | grep -i mongo
docker compose ps mongodb
```

- **`Authentication failed`** : le mot de passe de `.env` n'est pas celui que MongoDB a enregistré au premier démarrage (voir 4.2). C'est le cas si vous l'avez changé après coup. Voir 10.6.
- **MongoDB `unhealthy`** : lisez `docker compose logs mongodb`. La cause la plus courante est un disque plein (`df -h`).

### 10.5 Le formulaire de contact échoue

Dans l'admin, onglet E-mails, cliquez sur **Envoyer un e-mail de test** et lisez le message affiché. Les journaux montrent aussi la réponse de Brevo :

```bash
docker compose logs app | grep -i brevo
```

- `401` : la clé API est fausse ou révoquée.
- Une erreur sur l'expéditeur : l'adresse n'est pas sur un domaine authentifié dans Brevo.

### 10.6 Changer un mot de passe

- **`ADMIN_PASSWORD`** : modifiez `.env`, puis `docker compose up -d app`.
- **`ADMIN_SECRET`** : pareil, mais ressaisissez ensuite la clé Brevo dans l'admin.
- **`MONGO_ROOT_PASSWORD`** : changez-le d'abord dans MongoDB, puis dans `.env`.

  ```bash
  NOUVEAU=$(openssl rand -hex 24); echo "Nouveau mot de passe : $NOUVEAU"
  docker exec -i atelino-mongodb sh -c 'mongosh --quiet -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin admin' \
    <<< "db.changeUserPassword('atelino', '$NOUVEAU')"
  ```

  Mettez ensuite la nouvelle valeur dans `.env` (`MONGO_ROOT_PASSWORD=`) et lancez `docker compose up -d`.

### 10.7 Repartir de zéro

Cette commande **efface la base** : réglages de l'admin et compteurs. Faites d'abord une sauvegarde (étape 8).

```bash
docker compose down -v
docker compose up -d --build
```

### 10.8 « The Server Reference ID did not match the expected format » dans les journaux

Ce ne sont pas des erreurs du site. Atelino n'a aucune « Server Action », et ces lignes viennent de robots qui scannent tous les sites Next.js pour chercher des failles connues (la faille « React2Shell » de fin 2025, notamment). Ils arrivent souvent juste après la création du certificat, car les certificats sont publics.

Depuis la version du 7 décembre 2026, le site refuse ces requêtes avec une erreur 400 avant qu'elles atteignent Next.js, et ces lignes disparaissent. Si vous les voyez encore, mettez le site à jour (étape 9).

### 10.9 « no space left on device » pendant la construction

Le disque du serveur est plein. Regardez d'abord ce qui l'occupe :

```bash
df -h /
docker system df
```

Puis libérez de la place, dans cet ordre, en relançant `df -h /` entre chaque étape :

```bash
# 1. Le cache de construction de Docker (souvent plusieurs Go) : sans risque
docker builder prune -af

# 2. Les images qui ne servent à aucun conteneur, même arrêté : sans risque pour les sites en marche
docker image prune -af

# 3. Les journaux du système
sudo journalctl --vacuum-size=200M

# 4. Les conteneurs arrêtés
docker container prune -f
```

N'utilisez **pas** `docker system prune --volumes` ni `docker volume prune` : ces commandes peuvent effacer les bases MongoDB d'Atelino et de Waselni.

Relancez ensuite la construction :

```bash
cd /opt/atelino && docker compose up -d --build
```

Il faut environ 3 Go libres pendant la construction. Si le disque est petit, regardez aussi `du -sh /var/lib/docker/containers/*/*-json.log | sort -h | tail`. Les journaux des conteneurs Atelino sont plafonnés à 30 Mo, mais ceux d'autres conteneurs peuvent avoir beaucoup grossi.

---

## 11. Après la mise en ligne : Google et Bing

Le site fournit déjà un plan (`/sitemap.xml`), des titres et descriptions propres à chaque page en anglais et en français, et des données structurées. Il reste à le déclarer :

1. **Google Search Console** (search.google.com/search-console) :
   - ajoutez une propriété de type **Domaine** pour `atelino.fr` ;
   - prouvez que le domaine est à vous avec l'enregistrement **TXT** que Google donne, à ajouter dans la zone DNS ;
   - dans **Sitemaps**, soumettez `https://atelino.fr/sitemap.xml`.
2. **Bing Webmaster Tools** (bing.com/webmasters) : importez le site depuis la Search Console et soumettez le même sitemap. Cela couvre aussi DuckDuckGo, Ecosia et Qwant.
3. Vous pouvez aussi prouver la propriété par une balise plutôt que par le DNS. Mettez alors le code dans `.env` (`GOOGLE_SITE_VERIFICATION=` ou `BING_SITE_VERIFICATION=`), puis lancez `docker compose up -d --build app`. Ces codes sont lus pendant la construction, d'où le `--build`.

---

## Annexe A : installer Docker

Ce n'est utile que si l'étape 1.1 a échoué. Sur le serveur de Waselni, Docker est normalement déjà là.

**Rocky Linux / AlmaLinux / RHEL 9 :**

```bash
sudo dnf -y install dnf-plugins-core
sudo dnf config-manager --add-repo https://download.docker.com/linux/rhel/docker-ce.repo
sudo dnf -y install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker $USER      # puis déconnectez-vous et reconnectez-vous
```

**Ubuntu / Debian :**

```bash
curl -fsSL https://get.docker.com -o /tmp/get-docker.sh
less /tmp/get-docker.sh            # lisez le script avant de le lancer
sudo sh /tmp/get-docker.sh
sudo usermod -aG docker $USER      # puis déconnectez-vous et reconnectez-vous
```

---

## Annexe B : installer Traefik s'il n'existe pas

Ce n'est utile que si l'étape 1.2 n'a trouvé aucun Traefik. Si Waselni tourne déjà derrière un Traefik, ne faites pas cette annexe : un seul Traefik doit occuper les ports 80 et 443.

```bash
docker network create web
sudo mkdir -p /opt/traefik && sudo chown $USER:$USER /opt/traefik && cd /opt/traefik
touch acme.json && chmod 600 acme.json
nano docker-compose.yml
```

Contenu du fichier (remplacez `VOTRE_EMAIL` par l'adresse qui recevra les alertes d'expiration de Let's Encrypt) :

```yaml
services:
  traefik:
    image: traefik:v3.3
    container_name: traefik
    restart: always
    command:
      - --providers.docker=true
      - --providers.docker.exposedbydefault=false
      - --providers.docker.network=web
      - --entrypoints.web.address=:80
      - --entrypoints.web.http.redirections.entrypoint.to=websecure
      - --entrypoints.web.http.redirections.entrypoint.scheme=https
      - --entrypoints.websecure.address=:443
      - --certificatesresolvers.letsencrypt.acme.email=VOTRE_EMAIL
      - --certificatesresolvers.letsencrypt.acme.storage=/acme.json
      - --certificatesresolvers.letsencrypt.acme.httpchallenge.entrypoint=web
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
      - ./acme.json:/acme.json
    networks:
      - web

networks:
  web:
    external: true
```

```bash
docker compose up -d
docker compose logs -f traefik
```

Ouvrez les ports 80 et 443 dans le pare-feu s'ils ne le sont pas déjà :

- **Rocky Linux** :
  ```bash
  sudo firewall-cmd --permanent --add-service=http --add-service=https && sudo firewall-cmd --reload
  ```
- **Ubuntu** :
  ```bash
  sudo ufw allow 80,443/tcp
  ```

Reprenez ensuite à l'étape 2.

---

## Aide-mémoire

| Je veux… | Commande (depuis `/opt/atelino`) |
| --- | --- |
| voir l'état | `docker compose ps` |
| lire les journaux | `docker compose logs -f app` |
| redémarrer le site | `docker compose restart app` |
| mettre à jour | `git pull && docker compose up -d --build app` |
| arrêter le site (garder les données) | `docker compose down` |
| relancer | `docker compose up -d` |
| sauvegarder la base | `./scripts/backup-mongo.sh` |
| ouvrir l'admin | `https://atelino.fr/fr/admin/` |
