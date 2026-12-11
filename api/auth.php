<?php
/**
 * Orbit v1.0.0 - Auth helpers
 * - Token opaque (64 chars hex) stocke en BDD
 * - Header : Authorization: Bearer <token>
 * - Ou cookie httpOnly orbit_token (clubhub_token accepte en lecture seule, migration)
 * Les tokens sont stockes haches (SHA-256) en base : le clair n'existe que chez le client.
 */
require_once __DIR__ . '/config/db.php';

function token_hash(string $plain): string {
    return hash('sha256', $plain);
}

function token_generate(int $user_id): string {
    $token = bin2hex(random_bytes(32)); // 64 chars, renvoye au client une seule fois
    $expires = date('Y-m-d H:i:s', time() + TOKEN_TTL);
    db()->prepare('INSERT INTO auth_tokens (user_id, token, expires_at) VALUES (?,?,?)')
        ->execute([$user_id, token_hash($token), $expires]);
    return $token;
}

function token_revoke(string $token): void {
    db()->prepare('DELETE FROM auth_tokens WHERE token = ?')->execute([token_hash($token)]);
}

function current_user(): ?array {
    static $cached = null;
    if ($cached !== null) return $cached;

    $token = null;
    $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (stripos($auth, 'Bearer ') === 0) {
        $token = substr($auth, 7);
    } elseif (!empty($_COOKIE['orbit_token'])) {
        $token = $_COOKIE['orbit_token'];
    } elseif (!empty($_COOKIE['clubhub_token'])) {
        $token = $_COOKIE['clubhub_token']; // ancienne session (migration), sera reemise en orbit_token
    }
    if (!$token) return null;

    $stmt = db()->prepare('SELECT u.*, t.expires_at FROM users u JOIN auth_tokens t ON t.user_id = u.id WHERE t.token = ? AND t.expires_at > NOW() AND u.is_active = 1');
    $stmt->execute([token_hash($token)]);
    $u = $stmt->fetch();
    if (!$u) return null;

    // ne pas renvoyer le hash
    unset($u['password_hash']);
    $u['clubs_count'] = (int)db()->query('SELECT COUNT(*) FROM inscriptions WHERE user_id = ' . (int)$u['id'] . ' AND status = "active"')->fetchColumn();
    $u['events_count'] = (int)db()->query('SELECT COUNT(DISTINCT event_id) FROM presences WHERE user_id = ' . (int)$u['id'] . ' AND status IN ("registered","present")')->fetchColumn();
    $presStmt = db()->prepare('SELECT status, COUNT(*) n FROM presences WHERE user_id = ? GROUP BY status');
    $presStmt->execute([(int)$u['id']]);
    $presCounts = array_column($presStmt->fetchAll(), 'n', 'status');
    $presPresent = (int)($presCounts['present'] ?? 0);
    $presTotal = array_sum(array_map('intval', $presCounts));
    $u['attendance_rate'] = $presTotal > 0 ? round($presPresent / $presTotal * 100) : null;
    $cached = $u;
    return $u;
}

function require_auth(): array {
    $u = current_user();
    if (!$u) json_err('Unauthorized', 401);
    // Protection CSRF : les mutations authentifiees par cookie (sans Bearer)
    // doivent porter l'en-tete personnalise X-Requested-With, impossible a
    // emettre depuis un formulaire cross-site. Le Bearer est immunise par nature.
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
        $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        $viaBearer = stripos($auth, 'Bearer ') === 0;
        if (!$viaBearer && ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'fetch') {
            json_err('CSRF token missing', 403);
        }
    }
    return $u;
}

function require_role(string ...$roles): array {
    $u = require_auth();
    if (!in_array($u['role'], $roles, true)) json_err('Forbidden', 403);
    return $u;
}

function set_token_cookie(string $token): void {
    setcookie('orbit_token', $token, [
        'expires'  => time() + TOKEN_TTL,
        'path'     => '/',
        'secure'   => isset($_SERVER['HTTPS']),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function clear_token_cookie(): void {
    setcookie('orbit_token', '', [
        'expires'  => time() - 3600,
        'path'     => '/',
    ]);
    setcookie('clubhub_token', '', [
        'expires'  => time() - 3600,
        'path'     => '/',
    ]);
}
