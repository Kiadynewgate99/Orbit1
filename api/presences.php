<?php
/**
 * Orbit - /api/presences.php
 * GET    /api/presences.php?event_id=X   => inscrits presents pour un event
 * GET    /api/presences.php?my=1         => mes events inscrits
 * POST   /api/presences.php              => s'inscrire a un event (body: event_id)
 * PUT    /api/presences.php              => manager/admin : marquer present/absent/late
 *                                           (body: event_id, user_id, status, method?)
 * DELETE /api/presences.php?id=X         => se desinscrire (id = presence)
 */
require_once __DIR__ . '/config/db.php';
require_once __DIR__ . '/auth.php';

send_headers();

$u = require_auth();
$method = $_SERVER['REQUEST_METHOD'];
$id = get_int('id');

try {
    switch ($method) {
        case 'GET':    return presences_read($u);
        case 'POST':
            if (get_str('action') === 'validate_code') return presences_validate_code($u);
            return presences_create($u);
        case 'PUT':
        case 'PATCH':  return presences_mark($u);
        case 'DELETE': return presences_delete($u, $id);
        default:        json_err('Method not allowed', 405);
    }
} catch (Throwable $e) {
    error_log('Orbit API error: ' . $e->getMessage());
    json_err('Erreur serveur interne', 500);
}

function recount_event(int $event_id): void {
    db()->prepare('UPDATE events SET registered = (
        SELECT COUNT(*) FROM presences WHERE event_id = ? AND status IN ("registered","present")
    ) WHERE id = ?')->execute([$event_id, $event_id]);
}

function presence_code(int $event_id, int $user_id): string {
    $secret = orbit_secret();
    $raw = strtoupper(substr(hash_hmac('sha256', $event_id . ':' . $user_id, $secret), 0, 8));
    return substr($raw, 0, 4) . '-' . substr($raw, 4, 4);
}

function assert_can_manage_event(array $u, int $club_id): void {
    if ($u['role'] === 'student') json_err('Forbidden', 403);
    if ($u['role'] === 'manager' && (int)$u['managed_club_id'] !== $club_id) json_err('Forbidden', 403);
}

function presences_read(array $u): void {
    $event_id = get_int('event_id');
    $my = get_str('my');

    if (get_str('codes')) {
        // Codes de presence par membre (manager/admin uniquement) : saisie manuelle au guichet
        if ($event_id <= 0) json_err('event_id requis', 422);
        $stmt = db()->prepare('SELECT club_id FROM events WHERE id = ?');
        $stmt->execute([$event_id]);
        $event = $stmt->fetch();
        if (!$event) json_err('Event introuvable', 404);
        assert_can_manage_event($u, (int)$event['club_id']);

        $stmt = db()->prepare('SELECT p.user_id, u.matricule, u.name, p.status
                                 FROM presences p JOIN users u ON u.id = p.user_id
                                 WHERE p.event_id = ? AND p.status IN ("registered","present")
                                 ORDER BY u.name');
        $stmt->execute([$event_id]);
        $codes = [];
        foreach ($stmt->fetchAll() as $r) {
            $codes[] = ['user_id' => (int)$r['user_id'], 'matricule' => $r['matricule'], 'name' => $r['name'],
                        'status' => $r['status'], 'code' => presence_code($event_id, (int)$r['user_id'])];
        }
        json_ok(['event_id' => $event_id, 'event_code' => presence_code($event_id, 0), 'codes' => $codes]);
        return;
    }

    if ($my === '1') {
        $stmt = db()->prepare('SELECT e.*, c.name AS club_name, c.color AS club_color, p.id AS presence_id, p.status AS presence_status, p.checked_at
                                 FROM presences p
                                 JOIN events e ON e.id = p.event_id
                                 JOIN clubs c ON c.id = e.club_id
                                 WHERE p.user_id = ? AND p.status IN ("registered","present")
                                 ORDER BY e.date ASC, e.time ASC');
        $stmt->execute([(int)$u['id']]);
        json_ok($stmt->fetchAll());
        return;
    }

    if ($event_id > 0) {
        $stmt = db()->prepare('SELECT p.*, u.name, u.matricule, u.avatar
                                 FROM presences p
                                 JOIN users u ON u.id = p.user_id
                                 WHERE p.event_id = ? AND p.status IN ("registered","present")
                                 ORDER BY p.created_at ASC');
        $stmt->execute([$event_id]);
        json_ok($stmt->fetchAll());
        return;
    }

    json_err('event_id ou my=1 requis', 422);
}

function presences_create(array $u): void {
    $in = input_json();
    $event_id = (int)($in['event_id'] ?? 0);
    if ($event_id <= 0) json_err('event_id requis', 422);

    $pdo = db();
    $pdo->beginTransaction();
    try {
        // Verrouille la ligne event : controle de capacite atomique
        $stmt = $pdo->prepare('SELECT e.*, c.name AS club_name FROM events e JOIN clubs c ON c.id = e.club_id WHERE e.id = ? FOR UPDATE');
        $stmt->execute([$event_id]);
        $event = $stmt->fetch();
        if (!$event) { $pdo->rollBack(); json_err('Event introuvable', 404); }
        if ($event['date'] < date('Y-m-d')) { $pdo->rollBack(); json_err('Event termine', 422); }

        $existingStmt = $pdo->prepare('SELECT id, status FROM presences WHERE user_id = ? AND event_id = ? FOR UPDATE');
        $existingStmt->execute([(int)$u['id'], $event_id]);
        $row = $existingStmt->fetch();

        if ($row && in_array($row['status'], ['registered', 'present'], true)) {
            $pdo->commit();
            json_ok(['already_registered' => true, 'id' => (int)$row['id']]);
            return;
        }

        $countStmt = $pdo->prepare('SELECT COUNT(*) FROM presences WHERE event_id = ? AND status IN ("registered","present")');
        $countStmt->execute([$event_id]);
        if ((int)$countStmt->fetchColumn() >= (int)$event['capacity']) {
            $pdo->rollBack();
            json_err('Evenement complet', 409);
        }

        $isNew = !$row;
        if ($row) {
            $pdo->prepare('UPDATE presences SET status = "registered", method = "manual", checked_at = NULL, created_at = NOW() WHERE id = ?')->execute([$row['id']]);
            $presence_id = (int)$row['id'];
        } else {
            $pdo->prepare('INSERT INTO presences (user_id, event_id, status, method) VALUES (?,?,?,?)')
                ->execute([(int)$u['id'], $event_id, 'registered', 'manual']);
            $presence_id = (int)$pdo->lastInsertId();
        }

        recount_event($event_id);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }

    $pdo->prepare('INSERT INTO notifications (user_id, kind, icon, title, message, link) VALUES (?,?,?,?,?,?)')
        ->execute([(int)$u['id'], 'event', '◷', 'Inscription confirmee', "Vous etes inscrit a l'event.", 'agenda.html']);

    // Points uniquement lors de la toute premiere inscription (anti-farming)
    if ($isNew) {
        $pdo->prepare('UPDATE users SET points = points + 5 WHERE id = ?')->execute([(int)$u['id']]);
    }

    audit((int)$u['id'], 'REGISTER_EVENT', 'event', $event_id);
    json_ok(['registered' => true, 'id' => $presence_id], [], 201);
}

function presences_validate_code(array $u): void {
    // POST ?action=validate_code  body: {event_id, matricule, code}
    // Le code est propre a (event, user) : voir presence_code(). Manager/admin
    // pour autrui, ou l'utilisateur lui-meme avec son propre matricule.
    $in = input_json();
    $event_id = (int)($in['event_id'] ?? 0);
    $matricule = strtoupper(trim($in['matricule'] ?? ''));
    $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $in['code'] ?? ''));
    if ($event_id <= 0 || $matricule === '' || strlen($code) !== 8) json_err('event_id, matricule et code (8 caracteres) requis', 422);

    $stmt = db()->prepare('SELECT id FROM users WHERE matricule = ?');
    $stmt->execute([$matricule]);
    $target_id = (int)$stmt->fetchColumn();
    if (!$target_id) json_err('Matricule introuvable', 404);

    $stmt = db()->prepare('SELECT club_id FROM events WHERE id = ?');
    $stmt->execute([$event_id]);
    $event = $stmt->fetch();
    if (!$event) json_err('Event introuvable', 404);

    if ((int)$u['id'] !== $target_id) {
        assert_can_manage_event($u, (int)$event['club_id']);
    }

    $expected = str_replace('-', '', presence_code($event_id, $target_id));
    if (!hash_equals($expected, $code)) json_err('Code invalide', 403);

    db()->prepare('INSERT INTO presences (user_id, event_id, status, method, checked_at) VALUES (?,?, "present", "manual", NOW())
                   ON DUPLICATE KEY UPDATE status = "present", method = "manual", checked_at = NOW()')
        ->execute([$target_id, $event_id]);
    recount_event($event_id);
    audit((int)$u['id'], 'VALIDATE_CODE', 'event', $event_id, ['user_id' => $target_id]);
    json_ok(['marked' => true, 'user_id' => $target_id, 'status' => 'present']);
}

function presences_mark(array $u): void {
    $in = input_json();
    $event_id = (int)($in['event_id'] ?? 0);
    $user_id  = (int)($in['user_id'] ?? 0);
    $status   = $in['status'] ?? '';
    $method   = $in['method'] ?? 'manual';
    if ($event_id <= 0 || $user_id <= 0) json_err('event_id et user_id requis', 422);
    if (!in_array($status, ['registered', 'present', 'absent', 'late'], true)) json_err('Statut invalide', 422);
    if (!in_array($method, ['manual', 'qr', 'geo'], true)) $method = 'manual';

    $stmt = db()->prepare('SELECT club_id FROM events WHERE id = ?');
    $stmt->execute([$event_id]);
    $event = $stmt->fetch();
    if (!$event) json_err('Event introuvable', 404);

    if ($u['role'] === 'manager' && (int)$u['managed_club_id'] !== (int)$event['club_id']) {
        json_err('Forbidden', 403);
    }
    if ($u['role'] === 'student') json_err('Forbidden', 403);

    $checkedAt = in_array($status, ['present', 'late'], true) ? date('Y-m-d H:i:s') : null;
    db()->prepare('INSERT INTO presences (user_id, event_id, status, method, checked_at) VALUES (?,?,?,?,?)
                   ON DUPLICATE KEY UPDATE status = VALUES(status), method = VALUES(method), checked_at = VALUES(checked_at)')
        ->execute([$user_id, $event_id, $status, $method, $checkedAt]);

    recount_event($event_id);
    audit((int)$u['id'], 'MARK_PRESENCE', 'event', $event_id, ['user_id' => $user_id, 'status' => $status, 'method' => $method]);
    json_ok(['marked' => true, 'status' => $status]);
}

function presences_delete(array $u, int $id): void {
    if ($id <= 0) json_err('ID requis', 422);

    $stmt = db()->prepare('SELECT p.*, e.title FROM presences p JOIN events e ON e.id = p.event_id WHERE p.id = ? AND p.user_id = ?');
    $stmt->execute([$id, (int)$u['id']]);
    $row = $stmt->fetch();
    if (!$row) json_err('Presence introuvable', 404);

    db()->prepare('DELETE FROM presences WHERE id = ?')->execute([$id]);
    recount_event((int)$row['event_id']);

    audit((int)$u['id'], 'UNREGISTER_EVENT', 'event', $row['event_id']);
    json_ok(['unregistered' => true]);
}
