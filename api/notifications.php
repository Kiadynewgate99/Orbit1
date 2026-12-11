<?php
/**
 * Orbit v1.0.0 - /api/notifications.php
 * GET    /api/notifications.php
 * POST   /api/notifications.php?read_all=1  => tout marquer comme lu
 * POST   /api/notifications.php?id=X&read=1 => marquer une comme lue
 */
require_once __DIR__ . '/config/db.php';
require_once __DIR__ . '/auth.php';

send_headers();
$u = require_auth();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $stmt = db()->prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50');
    $stmt->execute([(int)$u['id']]);
    json_ok($stmt->fetchAll());
}

if ($method === 'POST') {
    if (get_str('broadcast')) {
        // POST /api/notifications.php?broadcast=1  body: {club_id, title, message, link?, audience?}
        // manager -> membres de son club ; admin -> club_id requis. audience: all|bureau (defaut all)
        $in = input_json();
        $club_id = (int)($in['club_id'] ?? 0);
        $title = trim($in['title'] ?? '');
        $message = trim($in['message'] ?? '');
        $audience = $in['audience'] ?? 'all';
        if ($club_id <= 0 || $title === '' || $message === '') json_err('club_id, title et message requis', 422);
        if (!in_array($audience, ['all', 'bureau'], true)) json_err('Audience invalide', 422);
        if ($u['role'] === 'manager' && (int)$u['managed_club_id'] !== $club_id) json_err('Forbidden', 403);
        if ($u['role'] === 'student') json_err('Forbidden', 403);

        $sql = 'SELECT user_id FROM inscriptions WHERE club_id = ? AND status = "active" AND user_id != ?';
        $params = [$club_id, (int)$u['id']];
        if ($audience === 'bureau') { $sql .= ' AND role_in_club IN ("bureau","president")'; }
        $stmt = db()->prepare($sql);
        $stmt->execute($params);
        $recipients = array_column($stmt->fetchAll(), 'user_id');

        $ins = db()->prepare('INSERT INTO notifications (user_id, kind, icon, title, message, link) VALUES (?,?,?,?,?,?)');
        foreach ($recipients as $rid) {
            $ins->execute([(int)$rid, 'club', '✉', $title, $message, $in['link'] ?? ('club.html?id=' . $club_id)]);
        }
        audit((int)$u['id'], 'BROADCAST', 'club', $club_id, ['recipients' => count($recipients), 'audience' => $audience]);
        json_ok(['sent' => true, 'recipients' => count($recipients)]);
    }
    if (get_str('read_all')) {
        db()->prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?')->execute([(int)$u['id']]);
        json_ok(['updated' => true]);
    }
    $id = get_int('id');
    if ($id > 0) {
        db()->prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')->execute([$id, (int)$u['id']]);
        json_ok(['updated' => true]);
    }
    json_err('Param manquant', 422);
}
json_err('Method not allowed', 405);
