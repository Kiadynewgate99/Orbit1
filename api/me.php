<?php
/**
 * Orbit - /api/me.php
 * GET          : utilisateur courant (ou 401)
 * PUT / PATCH  : met a jour son propre profil
 *                champs autorises : name, filiere, niveau, lang, theme, accessibility (JSON), hobbies (tableau)
 */
require_once __DIR__ . '/config/db.php';
require_once __DIR__ . '/auth.php';

send_headers();

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $u = current_user();
    if (!$u) json_err('Unauthorized', 401);
    json_ok($u);
}

if ($method === 'PUT' || $method === 'PATCH') {
    $u = require_auth();
    $in = input_json();

    // Changement de mot de passe : {current_password, new_password}
    if (isset($in['new_password'])) {
        $row = db()->prepare('SELECT password_hash FROM users WHERE id = ?');
        $row->execute([(int)$u['id']]);
        $hash = (string)$row->fetchColumn();
        if (!password_verify((string)($in['current_password'] ?? ''), $hash)) {
            json_err('Mot de passe actuel incorrect', 403);
        }
        if (strlen((string)$in['new_password']) < 6) json_err('Mot de passe : 6 caracteres minimum', 422);
        db()->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
            ->execute([password_hash((string)$in['new_password'], PASSWORD_BCRYPT), (int)$u['id']]);

        // Revoque les autres sessions (garde celle de la requete courante)
        $current = '';
        $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if (stripos($auth, 'Bearer ') === 0) $current = substr($auth, 7);
        elseif (!empty($_COOKIE['orbit_token'])) $current = $_COOKIE['orbit_token'];
        elseif (!empty($_COOKIE['clubhub_token'])) $current = $_COOKIE['clubhub_token'];
        if ($current !== '') {
            db()->prepare('DELETE FROM auth_tokens WHERE user_id = ? AND token != ?')->execute([(int)$u['id'], token_hash($current)]);
        } else {
            db()->prepare('DELETE FROM auth_tokens WHERE user_id = ?')->execute([(int)$u['id']]);
        }
        audit((int)$u['id'], 'CHANGE_PASSWORD', 'user', (int)$u['id']);
        json_ok(current_user_fresh((int)$u['id']));
    }

    $allowed = ['name', 'filiere', 'niveau', 'lang', 'theme'];
    if (array_key_exists('email', $in)) {
        $email = strtolower(trim((string)$in['email']));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) json_err('Email invalide', 422);
        $chk = db()->prepare('SELECT id FROM users WHERE email = ? AND id != ?');
        $chk->execute([$email, (int)$u['id']]);
        if ($chk->fetch()) json_err('Email deja utilise', 409);
        $allowed[] = 'email';
        $in['email'] = $email;
    }
    $sets = []; $params = [];
    foreach ($allowed as $k) {
        if (array_key_exists($k, $in)) { $sets[] = "$k = ?"; $params[] = $in[$k]; }
    }
    if (array_key_exists('accessibility', $in)) {
        $sets[] = 'accessibility = ?';
        $params[] = is_array($in['accessibility']) ? json_encode($in['accessibility']) : $in['accessibility'];
    }
    if (array_key_exists('hobbies', $in)) {
        $sets[] = 'hobbies = ?';
        $params[] = json_encode(array_values((array)$in['hobbies']));
    }
    if (!$sets) json_err('Rien a modifier', 422);

    $params[] = (int)$u['id'];
    db()->prepare('UPDATE users SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($params);

    if (array_key_exists('hobbies', $in)) {
        $uid = (int)$u['id'];
        db()->prepare('DELETE FROM user_hobbies WHERE user_id = ?')->execute([$uid]);
        $hobbyIns = db()->prepare('INSERT IGNORE INTO hobbies (slug, label) VALUES (?, ?)');
        $hobbySel = db()->prepare('SELECT id FROM hobbies WHERE slug = ?');
        $uhIns = db()->prepare('INSERT IGNORE INTO user_hobbies (user_id, hobby_id, weight) VALUES (?, ?, 1)');
        foreach ((array)$in['hobbies'] as $h) {
            $slug = strtolower(trim((string)$h));
            if ($slug === '') continue;
            $hobbyIns->execute([$slug, ucfirst($slug)]);
            $hobbySel->execute([$slug]);
            $hid = (int)$hobbySel->fetchColumn();
            if ($hid) $uhIns->execute([$uid, $hid]);
        }
    }

    audit((int)$u['id'], 'UPDATE_PROFILE', 'user', (int)$u['id']);
    $updated = current_user_fresh((int)$u['id']);
    json_ok($updated);
}

if ($method === 'DELETE') {
    // Desactivation du compte (droit a l'oubli hardware : soft-delete + revocation des sessions)
    $u = require_auth();
    db()->prepare('UPDATE users SET is_active = 0 WHERE id = ?')->execute([(int)$u['id']]);
    db()->prepare('DELETE FROM auth_tokens WHERE user_id = ?')->execute([(int)$u['id']]);
    audit((int)$u['id'], 'DELETE_ACCOUNT', 'user', (int)$u['id']);
    json_ok(['deleted' => true]);
}

json_err('Method not allowed', 405);

function current_user_fresh(int $id): ?array {
    $stmt = db()->prepare('SELECT * FROM users WHERE id = ?');
    $stmt->execute([$id]);
    $u = $stmt->fetch();
    if (!$u) return null;
    unset($u['password_hash']);
    $u['hobbies'] = json_decode($u['hobbies'] ?? '[]', true) ?: [];
    $u['accessibility'] = $u['accessibility'] ? json_decode($u['accessibility'], true) : null;
    return $u;
}
