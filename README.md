# Orbit

[![CI](https://github.com/Kiadynewgate99/Orbit1/actions/workflows/ci.yml/badge.svg)](https://github.com/Kiadynewgate99/Orbit1/actions/workflows/ci.yml)
![PHP](https://img.shields.io/badge/PHP-8.2-777BB4?logo=php&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

**Orbit** est une plateforme de gestion de la vie associative étudiante : annuaire de clubs, événements, agenda personnel, inscriptions, présences (avec codes de validation), notifications et pilotage (manager / admin). Aucune donnée de démonstration n'est livrée : la base démarre vide et tout est créé par les utilisateurs.

---

## Fonctionnalités

- **Comptes & rôles** — inscription, connexion par matricule, mot de passe oublié par email (jeton à usage unique), changement de mot de passe, suppression de compte (RGPD), export de ses données. Rôles `student` / `manager` / `admin`.
- **Clubs** — annuaire recherchable/filtrable/triable paginé, page club (membres, bureau, événements), création/édition par les admins, logo.
- **Événements** — création/édition/suppression par les managers, détection de conflits d'horaires, capacité gérée de façon atomique, export ICS.
- **Présences** — inscription/désinscription, marquage présent/absent/en retard (manuel), **codes de présence par membre** dérivés par HMAC, taux de présence par membre et par club.
- **Recommandations** — similarité cosinus entre centres d'intérêt de l'utilisateur et tags/catégories des clubs.
- **Notifications** — in-app (inscriptions, rappels J-1 par cron, messages broadcast du manager vers ses membres ou son bureau).
- **Administration** — gestion des utilisateurs (rôles, club managé, activation, reset), statistiques (séries mensuelles, répartition par filière, classement par points), journal d'audit filtrable et exportable, exports CSV/PDF/ICS/JSON, import CSV (clubs et utilisateurs).
- **Kiosk & carte** — écran d'accueil temps réel et carte du campus alimentés par l'API.

## Aperçu de l'interface

Captures réelles de l'application (données créées via l'API sur une base vide, aucun contenu fictif) :

| | |
|---|---|
| ![Accueil](docs/screenshots/01-landing.png) | ![Annuaire des clubs](docs/screenshots/02-annuaire.png) |
| ![Page d'un club](docs/screenshots/03-club.png) | ![Événements](docs/screenshots/04-evenements.png) |
| ![Tableau de bord étudiant](docs/screenshots/05-dashboard.png) | ![Agenda](docs/screenshots/06-agenda.png) |
| ![Classement](docs/screenshots/07-classement.png) | ![Espace responsable](docs/screenshots/08-manager.png) |
| ![Suivi des présences](docs/screenshots/09-presences.png) | ![Pilotage administrateur](docs/screenshots/10-admin.png) |

### Choix d'interface

**Direction artistique.** Système néo-brutaliste assumé : bordures noires de 2 px, ombres franches décalées, aplats saturés (orange `#FF4502`, lime `#C2FF01`, mauve `#DCB8FF`) sur fond noir/blanc selon le thème. Justification : identité étudiante immédiatement reconnaissable sans imagerie stock, contraste élevé (lisibilité en amphithéâtre comme en plein jour), et aucune dépendance graphique externe — tout est tenu par le design system CSS (`css/design-system.css`).

**Typographie.** Neue Machina (titres, chiffres KPI) pour le ton éditorial, police système pour le corps (lisibilité des listes denses), monospace pour les données (matricules, dates, codes). Les polices sont auto-hébergées dans `font/` : aucun appel tiers, fonctionnement hors-ligne du front.

**Coque unique par rôle.** La même structure (barre supérieure + barre latérale) sert l'étudiant, le manager et l'admin, avec des entrées adaptées au `role` du compte. Justification : apprentissage nul entre espaces, repérage constant de la navigation, retour visuel immédiat sur l'espace courant (élément actif inversé).

**Hiérarchie par l'action.** Un écran = une action primaire dominante (bouton orange) et au plus trois KPI chiffrés en tête de page. Les chiffres affichés sont toujours ceux de l'API en cours (clubs actifs, événements à venir, taux de présence personnel) — aucun compteur décoratif.

**Densité assumée des back-offices.** Manager et admin utilisent des tableaux et des graphiques sobres plutôt que des cartes marketing : à volume réel, la donnée doit rester scannable (membres, taux de présence moyen, répartition par filière, série mensuelle des inscriptions).

**États explicites.** Chaque page gère chargement, vide (« Aucun club trouvé », « Aucun événement programmé ») et erreur backend (`toast`) au lieu d'un écran blanc — l'utilisateur sait toujours si le problème vient des données ou du serveur.

**Thèmes et accessibilité de base.** Bascule clair/sombre/auto en `localStorage` synchronisée avec le thème du profil, cases à cocher activables au clavier (Entrée/Espace, `role="checkbox"`), focus visibles, et traduction de la coque (navigation) selon la langue choisie dans les paramètres.

### Justification par écran

- **Accueil** — preuve par les données : les compteurs et les « Prochains événements » du hero sont alimentés en direct par `/api/stats` et `/api/events` ; un seul CTA principal (« Se connecter »), le secondaire renvoie à l'annuaire public.
- **Annuaire** — recherche instantanée + tri + filtres par domaine ; cartes uniformes scannables en diagonale (initiales colorées du club, tags, compteur de membres) et pagination progressive (« Charger plus ») plutôt qu'une page unique interminable.
- **Page club** — l'identité du club d'abord (couleur dédiée, hero), puis onglets À propos / Événements / Membres pour ne pas mélanger présentation et listes ; l'export CSV des membres est à portée de clic dans l'onglet Membres.
- **Événements** — jauge de remplissage et badge « Bientôt complet » pour décider sans ouvrir la fiche ; bouton d'inscription unique, état « Inscrit ✓ » quand l'inscription est active, conflits d'horaire signalés par l'API.
- **Tableau de bord** — trois KPI personnels réels (clubs rejoints, événements à venir, taux de présence calculé depuis les présences) puis les prochains événements ; la carte classement reprend le rang et les points réels du compte.
- **Agenda** — vue mensuelle alignée sur les mois réels des événements, navigation par mois ; l'export ICS est généré par le backend pour rester cohérent avec les autres exports.
- **Classement** — podium tabulaire sobre (rang, matricule, filière, points, clubs) : la gamification reste lisible sans artifice, les données viennent de `/api/stats`.
- **Espace responsable** — vue de pilotage du club managé uniquement : membres actifs, événements, présence moyenne calculée sur les membres réels, graphiques construits depuis les événements et adhésions du club.
- **Présences** — le code d'événement est affiché en grand (lisible à distance, à projeter) ; la validation par matricule + code personnel couvre les étudiants sans téléphone ; compteurs scans/inscrits/taux synchronisés avec la base, export CSV des présences en un clic.
- **Administration** — pilotage plateforme : KPI globaux, série des inscriptions sur 12 mois (agrégat serveur), top 5 clubs par membres ; la gouvernance (utilisateurs, audit) est séparée de la simple consultation.

## Stack

| Couche | Technologie |
|---|---|
| Front | HTML / CSS / JS vanilla (aucun build), design system maison, thème clair/sombre/auto |
| Back | PHP 8.2 (PDO), API JSON, Apache (`.htaccess`, URLs propres) |
| Base | MySQL 8.0 / MariaDB 10.3+ |
| Auth | bcrypt, tokens opaques **hachés SHA-256** en base (24 h), cookie httpOnly `SameSite=Lax`, protection CSRF sur les mutations par cookie, rate-limiting login/reset |
| Emails | SMTP direct (STARTTLS/SSL, AUTH LOGIN) ou `mail()` en dev |
| Ops | Docker Compose, CI GitHub Actions, cron rappels + anonymisation RGPD, script de backup avec rotation |

## Démarrage rapide

### Avec Docker (recommandé)

```bash
cp .env.docker.example .env   # ajuster JWT_SECRET et ORBIT_ADMIN_PASSWORD
docker compose up -d --build
# http://localhost:8080
```

Le premier démarrage importe le schéma et crée l'administrateur défini par `ORBIT_ADMIN_MATRICULE` / `ORBIT_ADMIN_EMAIL` / `ORBIT_ADMIN_PASSWORD` / `ORBIT_ADMIN_NAME`.

### Sans Docker (PHP + MySQL locaux)

```bash
mysql -u root -p < database/schema.sql
export CLUBHUB_DB_HOST=localhost CLUBHUB_DB_NAME=orbit CLUBHUB_DB_USER=root CLUBHUB_DB_PASS=
php scripts/create-admin.php ADMIN admin@univ.mg 'mot-de-passe-fort' 'Admin Orbit'
php -S 127.0.0.1:8099 -t .
# http://127.0.0.1:8099
```

## Variables d'environnement

| Variable | Défaut | Description |
|---|---|---|
| `CLUBHUB_DB_HOST` / `ORBIT_DB_HOST` | `localhost` | Hôte MySQL |
| `CLUBHUB_DB_NAME` / `ORBIT_DB_NAME` | `orbit` | Base de données |
| `CLUBHUB_DB_USER` / `ORBIT_DB_USER` | `root` | Utilisateur MySQL |
| `CLUBHUB_DB_PASS` / `ORBIT_DB_PASS` | *(vide)* | Mot de passe MySQL |
| `CLUBHUB_JWT_SECRET` / `ORBIT_JWT_SECRET` | — | **Obligatoire en production** (`ORBIT_ENV=production`) : secret des codes de présence |
| `ORBIT_ENV` | `development` | Mettre `production` en déploiement réel |
| `CLUBHUB_ALLOWED_ORIGIN` / `ORBIT_ALLOWED_ORIGIN` | *(vide = même origine)* | Origine CORS précise si le front est sur un autre domaine |
| `ORBIT_SMTP_HOST/PORT/USER/PASS/SECURE/FROM` | — | SMTP pour les emails (reset, rappels) |
| `ORBIT_ADMIN_*` | — | Premier admin créé par `setup.php` / l'entrypoint Docker |
| `ORBIT_DEBUG_RESET_TOKEN=1` | — | Dev uniquement : le lien de reset est retourné dans la réponse API |

## Architecture

```
.
├── index.html … settings.html   # 18 pages (public, compte, manager, admin, kiosk, carte)
├── password-reset.html          # réinitialisation par lien email
├── js/
│   ├── app.js                   # coque, navigation, thème, toasts, session, i18n chrome
│   ├── api.js                   # client API (toutes les données viennent du backend)
│   ├── admin.js / manager.js    # back-offices
├── css/ · font/ · assets/
├── api/                         # endpoints PHP (auth, clubs, events, presences, …)
│   ├── config/db.php            # PDO, réponses JSON, audit, secret
│   └── mail.php                 # SMTP / mail()
├── database/schema.sql          # 11 tables (aucune donnée livrée)
├── scripts/
│   ├── create-admin.php         # bootstrap administrateur (CLI)
│   ├── reminders.php            # cron : rappels J-1, absences, anonymisation RGPD
│   └── backup.sh                # mysqldump + rotation
├── tests/smoke.py               # tests d'intégration de bout en bout
├── Dockerfile · docker-compose.yml
└── .github/workflows/ci.yml
```

La référence complète des endpoints est dans [`BACKEND.md`](BACKEND.md) et sur la page [`docs.html`](docs.html).

## Tests

```bash
# Prérequis : base importée (database/schema.sql), admin créé, API servie
ORBIT_ADMIN_MATRICULE=ADMIN ORBIT_ADMIN_PASSWORD='…' python3 tests/smoke.py
```

Le smoke test est volontairement **autonome** : à partir du seul compte admin, il crée un club, promeut un manager, inscrit des étudiants et vérifie inscriptions, capacité, codes de présence, broadcast, export ICS et le reset. La CI (`.github/workflows/ci.yml`) exécute le lint PHP/JS, ce smoke test contre un MySQL de service, et un build Docker.

## Tâches planifiées & production

```cron
0 18 * * * php /chemin/vers/scripts/reminders.php   # rappels J-1 (+emails opt-in), absences, anonymisation >3 ans
0 3  * * * /chemin/vers/scripts/backup.sh           # sauvegardes SQL gzip, rétention 7 jours (RETENTION_DAYS)
```

Points de vigilance production : HTTPS obligatoire, `ORBIT_ENV=production` + `JWT_SECRET` fort, `ORBIT_ALLOWED_ORIGIN` restreint au domaine du front, SMTP configuré (sinon les emails de reset ne partent pas), sauvegardes testées par une restauration réelle.

## Sécurité

Requêtes préparées partout, bcrypt, tokens hachés, CSRF sur les mutations par cookie, rate-limiting (5 échecs login / 15 min, 3 demandes de reset / heure / IP), uploads images uniquement (validation MIME, noms aléatoires, exécution PHP interdite dans `uploads/`), journal d'audit, en-têtes de sécurité Apache. Détails dans `BACKEND.md`.

## Licence

[MIT](LICENSE)
