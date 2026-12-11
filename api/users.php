<?php
/**
 * Orbit - /api/users.php  (admin uniquement)
 * GET ?q=&role=&page=&per_page= : liste paginee des utilisateurs
 * PUT ?id=X                      : role / is_active / filiere / niveau
 * POST ?action=reset_password&id=X : genere un mot de passe temporaire (renvoye une seule fois)
 */
require_once __DIR__ . '/config/db.php';
require_once __DIR__ . '/auth.php';

send_headers();
$u = require_role('admin');
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $q = get_str('q');
    $role = get_str('role');
    $page = max(1, (int)($_GET['page'] ?? 1));
    $per = min(100, max(1, (int)($_GET['per_page'] ?? 50)));
    $offset = ($page - 1) * $per;

    $where = ['1=1']; $params = [];
    if ($q !== '') {
        $where[] = '(name LIKE ? OR matricule LIKE ? OR email LIKE ?)';
        $like = '%' . $q . '%';
        $params = [$like, $like, $like];
    }
    if ($role !== '') { $where[] = 'role = ?'; $params[] = $role; }

    $sqlWhere = implode(' AND ', $where);
    $stmt = db()->prepare("SELECT id, matricule, email, name, avatar, avatar_url, role, filiere, niveau, lang, theme, points, is_active, created_at, last_login_at
                           FROM users WHERE $sqlWhere ORDER BY name ASC LIMIT $per OFFSET $offset");
    $stmt->execute($params);

    $count = db()->prepare("SELECT COUNT(*) FROM users WHERE $sqlWhere");
    $count->execute($params);

    json_ok($stmt->fetchAll(), ['total' => (int)$count->fetchColumn(), 'page' => $page, 'per_page' => $per]);
}

if ($method === 'PUT' || $method === 'PATCH') {
    $id = get_int('id');
    if ($id <= 0) json_err('ID requis', 422);
    $in = input_json();

    if ((int)$u['id'] === $id && isset($in['is_active']) && !$in['is_active']) {
        json_err('Vous ne pouvez pas desactiver votre propre compte', 422);
    }

    $allowed = ['role', 'filiere', 'niveau', 'is_active', 'managed_club_id'];
    $sets = []; $params = [];
    foreach ($allowed as $k) {
        if (array_key_exists($k, $in)) { $sets[] = "$k = ?"; $params[] = $in[$k]; }
    }
    if (!$sets) json_err('Rien a modifier', 422);
    $params[] = $id;

    // Revoke les sessions si le compte est desactive
    db()->prepare('UPDATE users SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($params);
    if (isset($in['is_active']) && !$in['is_active']) {
        db()->prepare('DELETE FROM auth_tokens WHERE user_id = ?')->execute([$id]);
    }

    audit((int)$u['id'], 'UPDATE_USER', 'user', $id);
    json_ok(['updated' => true]);
}

if ($method === 'POST' && get_str('action') === 'reset_password') {
    $id = get_int('id');
    if ($id <= 0) json_err('ID requis', 422);
    $temp = bin2hex(random_bytes(6));
    db()->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
        ->execute([password_hash($temp, PASSWORD_BCRYPT), $id]);
    audit((int)$u['id'], 'RESET_PASSWORD', 'user', $id);
    json_ok(['temporary_password' => $temp]);
}

json_err('Method not allowed', 405);
