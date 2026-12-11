# Orbit — Backend PHP/MySQL

## Stack
- PHP 8.1+ (PDO, JSON, password_hash, random_bytes)
- MySQL 5.7+ / MariaDB 10.3+
- Apache (`.htaccess`) ou tout serveur supportant PHP

## Installation locale (XAMPP / WAMP / MAMP)

```bash
# 1. Copier le projet dans le repertoire web
cp -r orbit/ /xampp/htdocs/orbit

# 2. Demarrer Apache + MySQL depuis XAMPP

# 3. Creer la base (schema seul : aucune donnee de demonstration livree)
mysql -u root -p < database/schema.sql

# 3b. Premier compte administrateur (CLI uniquement)
php scripts/create-admin.php ADMIN admin@univ.mg 'mot-de-passe-fort' 'Admin Orbit'

# 4. Configurer la connexion via variables d'environnement (voir .env.example) :
export CLUBHUB_DB_HOST=localhost
export CLUBHUB_DB_NAME=orbit
export CLUBHUB_DB_USER=root
export CLUBHUB_DB_PASS=
export CLUBHUB_JWT_SECRET=your-secret-key

# 5. Tester l'API
curl http://localhost/orbit/api/health
# -> {"ok":true,"data":{"service":"ClubHub API","version":"1.0.0","status":"ok"}}
```

## Comptes

Aucun compte n'est fourni : creez le premier administrateur avec `scripts/create-admin.php`, puis laissez les utilisateurs s'inscrire via `register.html`. Un administrateur peut promouvoir un compte en manager et l'assigner a un club via `PUT /api/users`.

## Endpoints

| Methode | URL                              | Description                          | Auth |
|---------|----------------------------------|--------------------------------------|------|
| GET     | /api/health                      | Health check                         | -    |
| POST    | /api/login                       | Connexion (matricule + password)     | -    |
| POST    | /api/logout                      | Deconnexion                          | -    |
| GET     | /api/me                          | Utilisateur courant                  | x    |
| GET     | /api/clubs                       | Liste clubs (?q=&category=&sort=)   | -    |
| GET     | /api/clubs?id=2                  | Detail d'un club                     | -    |
| POST    | /api/clubs                       | Creer un club                        | admin |
| PUT     | /api/clubs?id=2                  | Modifier un club                     | admin |
| DELETE  | /api/clubs?id=2                  | Archiver un club                     | admin |
| GET     | /api/events                      | Liste events (?from=&to=&club_id=)   | -    |
| POST    | /api/events                      | Creer un event                       | manager+ |
| DELETE  | /api/events?id=5                 | Supprimer un event                   | manager+ |
| GET     | /api/inscriptions                | Mes clubs inscrits                   | x    |
| GET     | /api/inscriptions?type=events    | Mes events inscrits                  | x    |
| POST    | /api/inscriptions                | Rejoindre un club (body: club_id)    | x    |
| DELETE  | /api/inscriptions                | Quitter un club (body: club_id)      | x    |
| GET     | /api/notifications               | Mes notifications                    | x    |
| POST    | /api/notifications?read_all=1    | Tout marquer comme lu                | x    |
| GET     | /api/stats                       | Statistiques globales / par club     | x    |
| GET     | /api/presences?my=1 / ?event_id= | Mes events / inscrits d'un event     | x    |
| POST    | /api/presences                   | S'inscrire a un event                | x    |
| PUT     | /api/presences                   | Marquer present/absent/late          | manager+ |
| DELETE  | /api/presences?id=X              | Se desinscrire d'un event            | x    |
| PUT     | /api/events?id=5                 | Modifier un event                    | manager+ |
| PUT     | /api/me                          | Modifier son profil (name, hobbies, accessibilite...) | x |
| DELETE  | /api/me                          | Desactiver son compte                | x    |
| GET     | /api/users?q=&role=              | Liste utilisateurs paginee           | admin |
| PUT     | /api/users?id=X                  | Role / activation d'un utilisateur   | admin |
| POST    | /api/users?action=reset_password&id=X | Mot de passe temporaire          | admin |
| GET     | /api/recommend                   | Clubs recommandes (cosinus hobbies)  | x    |
| GET     | /api/club_members?club_id=X      | Membres + taux de presence           | x    |
| GET     | /api/search?q=                   | Recherche clubs/events               | -    |
| GET     | /api/export?type=...             | Export CSV / rapport club            | x    |
| POST    | /api/import                      | Import CSV clubs ou users            | manager+ |
| POST    | /api/upload                      | Upload avatar/logo (images)          | x    |
| GET     | /api/audit                       | Journal d'audit filtre               | admin |

## Securite

- Mots de passe : `password_hash` (bcrypt)
- Tokens : 64 chars hex stockes en BDD, expiration 24h
- Uploads : images uniquement (validation MIME), noms aleatoires, execution PHP interdite dans `uploads/`
- `api/setup.php` : CLI uniquement (403 sur le web)
- Codes de presence : HMAC par (event, user), listes reservees manager/admin (`GET /api/presences?codes=1`)
- Cookie httpOnly + SameSite=Lax (anti-XSS / CSRF)
- Toutes les requetes SQL en requetes preparees (anti-injection)
- Headers CORS restrictifs (a configurer en prod)
- Audit log de toutes les actions sensibles

## Branchement cote front

Le front (`js/api.js`) appelle directement l'API PHP (`api/*.php`) :
aucun mode mock ni donnee statique. `js/app.js` ne contient que des
utilitaires d'interface (icones SVG, theme, navigation, toasts).

## Schema BDD

8 tables :
- `users` — comptes (matricule, role, filiere, points, managed_club_id)
- `clubs` — clubs (slug, name, category, color, tags JSON, status)
- `events` — evenements (club_id, date, time, capacity, registered)
- `inscriptions` — liaison user/club/an + role
- `presences` — liaison user/event + statut
- `notifications` — alertes par user
- `audit_log` — journal immutable
- `auth_tokens` — tokens de session

## Algorithmes implementes

- Detection de conflits d'horaires (`/api/events` : tableau `conflicts`)
- Pagination (LIMIT/OFFSET)
- Compteurs agreges (membres par club, par filiere)
- Hash bcrypt pour mots de passe
- Tokens aleatoires 64 chars (random_bytes)
- Audit log automatique sur chaque action

## Tache planifiee : rappels de presence

```cron
0 18 * * * php /chemin/vers/Orbit1/scripts/reminders.php
```
Envoie un rappel J-1 aux inscrits (une seule fois par evenement/personne) et
passe en `absent` les inscrits des evenements passes non scannes. CLI uniquement
(`scripts/.htaccess` bloque aussi l'acces web).

## Tests

```bash
mysql -u root -p < database/schema.sql
php -S 127.0.0.1:8099 -t .
ORBIT_ADMIN_MATRICULE=ADMIN ORBIT_ADMIN_PASSWORD=... python3 tests/smoke.py
```

## Production checklist

- [ ] HTTPS obligatoire (Let's Encrypt)
- [ ] Changer `JWT_SECRET` et `DB_PASS`
- [ ] Limiter `ALLOWED_ORIGIN` au domaine frontend
- [ ] Activer le rate limiting (ex: fail2ban)
- [ ] Sauvegardes automatiques (mysqldump cron)
- [ ] Monitoring (Prometheus + Grafana)
- [ ] Logs centralises (Loki)
- [ ] RGPD : duree de retention 3 ans, anonymisation
