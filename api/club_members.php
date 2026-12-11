<?php
/**
 * Orbit v1.0.0 - /api/club_members.php
 * GET /api/club_members.php?club_id=X  -> liste des membres d'un club avec stats de presence
 *
 * Renvoie pour chaque membre : id, name, matricule, avatar, filiere, role_in_club,
 * events_total, events_present, events_absent, presence_rate
 */
require_once __DIR__ . '/config/db.php';
require_once __DIR__ . '/auth.php';

send_headers();
$u = require_auth();

$club_id = get_int('club_id');
if ($club_id <= 0) json_err('club_id requis', 422);

$club = db()->prepare('SELECT * FROM clubs WHERE id = ?');
$club->execute([$club_id]);
$club = $club->fetch();
if (!$club) json_err('Club introuvable', 404);

if ($u['role'] === 'manager' && (int)$u['managed_club_id'] !== $club_id) {
    json_err('Forbidden', 403);
}

$members = db()->prepare('SELECT u.id, u.name, u.matricule, u.avatar, u.filiere, u.role,
                                 i.role_in_club, i.joined_at,
                                 COUNT(p.id) AS events_total,
                                 SUM(p.status = "present") AS events_present,
                                 SUM(p.status = "registered") AS events_registered,
                                 SUM(p.status = "absent") AS events_absent,
                                 SUM(p.status = "late") AS events_late
                          FROM inscriptions i
                          JOIN users u ON u.id = i.user_id
                          LEFT JOIN events e ON e.club_id = i.club_id
                          LEFT JOIN presences p ON p.event_id = e.id AND p.user_id = u.id
                          WHERE i.club_id = ? AND i.status = "active"
                          GROUP BY u.id, i.role_in_club, i.joined_at
                          ORDER BY i.role_in_club DESC, u.name');
$members->execute([$club_id]);
$rows = $members->fetchAll();

$result = [];
foreach ($rows as $m) {
    $total = (int)$m['events_total'];
    $present = (int)($m['events_present'] ?? 0);
    $result[] = [
        'id'            => (int)$m['id'],
        'name'          => $m['name'],
        'matricule'     => $m['matricule'],
        'avatar'        => $m['avatar'],
        'filiere'       => $m['filiere'],
        'role'          => $m['role'],
        'role_in_club'  => $m['role_in_club'],
        'joined_at'     => $m['joined_at'],
        'events_total'  => $total,
        'events_present' => $present,
        'events_registered' => (int)($m['events_registered'] ?? 0),
        'events_absent' => (int)($m['events_absent'] ?? 0),
        'events_late'   => (int)($m['events_late'] ?? 0),
        'presence_rate' => $total > 0 ? round($present / $total * 100, 1) : null,
    ];
}

json_ok([
    'club_id'  => $club_id,
    'club_name' => $club['name'],
    'total'    => count($result),
    'members'  => $result,
]);