<?php
/**
 * Orbit v1.0.0 - /api/stats.php
 * Statistiques globales (admin) ou par club (manager)
 */
require_once __DIR__ . '/config/db.php';
require_once __DIR__ . '/auth.php';

send_headers();
$u = current_user(); // agregeats publics OK en anonyme (landing/kiosk), detail reserve aux connectes

$out = [];

$counts = db()->query('
    SELECT
      (SELECT COUNT(*) FROM clubs WHERE status = "active") AS clubs_total,
      (SELECT COUNT(*) FROM clubs WHERE status = "incubation") AS clubs_incubation,
      (SELECT COUNT(*) FROM users WHERE is_active = 1) AS users_total,
      (SELECT COUNT(*) FROM inscriptions WHERE status = "active") AS inscriptions_total,
      (SELECT COUNT(*) FROM events WHERE date >= CURDATE()) AS events_upcoming,
      (SELECT COUNT(*) FROM events) AS events_total
')->fetch();
foreach (['clubs_total', 'clubs_incubation', 'users_total', 'inscriptions_total', 'events_upcoming', 'events_total'] as $k) {
    $out[$k] = (int)$counts[$k];
}

// top 5 clubs par membres
$out['top_clubs'] = db()->query('
    SELECT c.id, c.name, c.color, c.category,
           (SELECT COUNT(*) FROM inscriptions i WHERE i.club_id = c.id AND i.status = "active") AS members
    FROM clubs c
    WHERE c.status = "active"
    ORDER BY members DESC
    LIMIT 5
')->fetchAll();

// repartition par filiere
$out['by_filiere'] = db()->query('
    SELECT COALESCE(filiere, "Non renseigne") AS filiere, COUNT(*) AS n
    FROM users WHERE is_active = 1
    GROUP BY filiere
    ORDER BY n DESC
')->fetchAll();

// Inscriptions par mois (12 derniers mois, pour les graphiques admin) — agregat public
$out['inscriptions_by_month'] = db()->query("
    SELECT DATE_FORMAT(joined_at, '%Y-%m') AS mois, COUNT(*) AS n
    FROM inscriptions
    WHERE joined_at >= DATE_SUB(CURDATE(), INTERVAL 11 MONTH)
    GROUP BY mois ORDER BY mois ASC
")->fetchAll();

if (!$u) {
    // Anonyme : agregats publics seulement (pas de classement nominatif)
    json_ok($out);
}


$out['users_ranking'] = db()->query('
    SELECT u.matricule, u.name, u.avatar, u.filiere, u.points,
           (SELECT COUNT(*) FROM inscriptions i WHERE i.user_id = u.id AND i.status = "active") AS clubs_count
    FROM users u
    WHERE u.is_active = 1
    ORDER BY u.points DESC
    LIMIT 20
')->fetchAll();

json_ok($out);
