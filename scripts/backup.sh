#!/bin/sh
# Orbit - sauvegarde MySQL quotidienne avec rotation.
# Variables : CLUBHUB_DB_HOST (defaut localhost), CLUBHUB_DB_NAME (orbit),
#             CLUBHUB_DB_USER (root), CLUBHUB_DB_PASS, RETENTION_DAYS (7)
# Cron conseille : 0 3 * * * /chemin/vers/Orbit1/scripts/backup.sh
set -eu

DIR="$(cd "$(dirname "$0")/.." && pwd)/backups"
mkdir -p "$DIR"

HOST="${CLUBHUB_DB_HOST:-localhost}"
NAME="${CLUBHUB_DB_NAME:-orbit}"
USER="${CLUBHUB_DB_USER:-root}"
PASS="${CLUBHUB_DB_PASS:-}"
RETENTION="${RETENTION_DAYS:-7}"
STAMP="$(date +%Y%m%d-%H%M%S)"
FILE="$DIR/orbit-$STAMP.sql.gz"

MYSQL_PWD="$PASS" mysqldump -h "$HOST" -u "$USER" "$NAME" | gzip > "$FILE"
echo "Sauvegarde creee : $FILE"

find "$DIR" -name 'orbit-*.sql.gz' -mtime +"$RETENTION" -delete
echo "Rotation : fichiers de plus de $RETENTION jours supprimes."
