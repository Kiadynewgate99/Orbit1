<?php
/**
 * Orbit - /api/password_reset.php
 * POST {matricule, email}        : genere un token a usage unique (1h), envoye a l'email du compte.
 *                                  Reponse toujours generique (pas d'enumeration de comptes).
 * POST {token, new_password}     : redefinit le mot de passe et revoque toutes les sessions.
 * En dev sans serveur mail, definir ORBIT_DEBUG_RESET_TOKEN=1 pour recevoir
 * le token dans la reponse (jamais en production).
 */
require_once __DIR__ . '/config/db.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/mail.php';

send_headers();
if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_err('Method not allowed', 405);

$in = input_json();

if (isset($in['token'])) {
    $token = trim((string)$in['token']);
    $newPassword = (string)($in['new_password'] ?? '');
    if (strlen($token) < 16) json_err('Token invalide', 422);
    if (strlen($newPassword) < 6) json_err('Mot de passe : 6 caracteres minimum', 422);

    $hash = hash('sha256', $token);
    $stmt = db()->prepare('SELECT id, user_id, expires_at, used_at FROM password_resets WHERE token_hash = ?');
    $stmt->execute([$hash]);
    $row = $stmt->fetch();
    if (!$row || $row['used_at'] !== null || strtotime($row['expires_at']) < time()) {
        json_err('Token invalide ou expire', 422);
    }

    db()->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
        ->execute([password_hash($newPassword, PASSWORD_BCRYPT), (int)$row['user_id']]);
    db()->prepare('UPDATE password_resets SET used_at = NOW() WHERE id = ?')->execute([$row['id']]);
    db()->prepare('DELETE FROM auth_tokens WHERE user_id = ?')->execute([(int)$row['user_id']]);
    audit((int)$row['user_id'], 'PASSWORD_RESET', 'user', (int)$row['user_id']);
    json_ok(['reset' => true]);
}

// Demande : {matricule, email}
$matricule = strtoupper(trim($in['matricule'] ?? ''));
$email = strtolower(trim($in['email'] ?? ''));
$generic = ['sent' => true, 'message' => 'Si un compte correspond, un lien de reinitialisation vient d etre envoye par email.'];

$rl = db()->prepare("SELECT COUNT(*) FROM audit_log WHERE action = 'REQUEST_PASSWORD_RESET' AND ip = ? AND created_at > DATE_SUB(NOW(), INTERVAL 1 HOUR)");
$rl->execute([$_SERVER['REMOTE_ADDR'] ?? '']);
if ((int)$rl->fetchColumn() >= 3) {
    // Reponse generique conservee (pas de signal d'enumeration), simplement rien n'est envoye.
    json_ok(['sent' => true, 'message' => 'Si un compte correspond, un lien de reinitialisation vient d etre envoye par email.']);
}

$stmt = db()->prepare('SELECT id, email FROM users WHERE matricule = ? AND email = ? AND is_active = 1');
$stmt->execute([$matricule, $email]);
$user = $stmt->fetch();
if ($user) {
    db()->prepare('DELETE FROM password_resets WHERE user_id = ? AND used_at IS NULL')->execute([(int)$user['id']]);
    $token = bin2hex(random_bytes(24));
    db()->prepare('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?,?, DATE_ADD(NOW(), INTERVAL 1 HOUR))')
        ->execute([(int)$user['id'], hash('sha256', $token)]);

    $link = 'password-reset.html?token=' . $token;
    $subject = 'Orbit - Reinitialisation de mot de passe';
    $body = "Bonjour,\n\nPour reinitialiser votre mot de passe Orbit, ouvrez ce lien (valide 1 heure) :\n$link\n\nSi vous n'avez rien demande, ignorez ce message.";
    mail_send($user['email'], $subject, $body);

    $generic['sent'] = true;
    if (getenv('ORBIT_DEBUG_RESET_TOKEN') === '1') {
        $generic['debug_token'] = $token;
    }
    audit((int)$user['id'], 'REQUEST_PASSWORD_RESET', 'user', (int)$user['id']);
}

json_ok($generic);
