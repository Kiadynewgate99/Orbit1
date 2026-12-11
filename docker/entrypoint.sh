#!/bin/sh
set -e

DB_HOST="${CLUBHUB_DB_HOST:-db}"
DB_NAME="${CLUBHUB_DB_NAME:-orbit}"
DB_USER="${CLUBHUB_DB_USER:-orbit}"
DB_PASS="${CLUBHUB_DB_PASS:-}"

echo "[entrypoint] Attente de MySQL sur $DB_HOST ..."
for i in $(seq 1 30); do
  if php -r '$h=getenv("CLUBHUB_DB_HOST")?:"db"; $u=getenv("CLUBHUB_DB_USER")?:"orbit"; $p=getenv("CLUBHUB_DB_PASS")?:""; try { new PDO("mysql:host=$h", $u, $p); exit(0); } catch (Exception $e) { exit(1); }' 2>/dev/null; then
    break
  fi
  sleep 2
done

# Import du schema uniquement si les tables n'existent pas encore
TABLES=$(mysql -h "$DB_HOST" -u "$DB_USER" -p"$DB_PASS" -N -e "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='${DB_NAME}' AND TABLE_NAME='users';" 2>/dev/null || echo 0)
if [ "$TABLES" = "0" ]; then
  echo "[entrypoint] Import du schema dans la base $DB_NAME ..."
  mysql -h "$DB_HOST" -u "$DB_USER" -p"$DB_PASS" < /var/www/html/database/schema.sql
fi

# Premier administrateur si les variables sont fournies
if [ -n "${ORBIT_ADMIN_MATRICULE:-}" ] && [ -n "${ORBIT_ADMIN_PASSWORD:-}" ]; then
  php /var/www/html/scripts/create-admin.php \
    "$ORBIT_ADMIN_MATRICULE" \
    "${ORBIT_ADMIN_EMAIL:-admin@orbit.local}" \
    "$ORBIT_ADMIN_PASSWORD" \
    "${ORBIT_ADMIN_NAME:-Administrateur}" || true
fi

exec docker-php-entrypoint "$@"
