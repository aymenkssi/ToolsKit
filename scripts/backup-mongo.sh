#!/usr/bin/env bash
# Sauvegarde de la base MongoDB d'Atelino (réglages de l'admin et compteurs).
# À lancer depuis le dossier du projet sur le serveur :  ./scripts/backup-mongo.sh
# Écrit backups/atelino-AAAA-MM-JJ-HHMM.gz et garde les 14 plus récentes.
# Le mot de passe est lu à l'intérieur du conteneur : il n'apparaît pas dans la
# liste des processus du serveur.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p backups
chmod 700 backups
file="backups/atelino-$(date +%Y-%m-%d-%H%M).gz"
docker exec atelino-mongodb sh -c \
  'mongodump --quiet --uri "mongodb://$MONGO_INITDB_ROOT_USERNAME:$MONGO_INITDB_ROOT_PASSWORD@localhost:27017/?authSource=admin" --db atelino --archive --gzip' \
  > "$file"
chmod 600 "$file"
ls -1t backups/atelino-*.gz | tail -n +15 | xargs -r rm --
echo "Sauvegarde écrite : $file ($(du -h "$file" | cut -f1))"
