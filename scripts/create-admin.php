<?php
/**
 * Orbit - cree (ou promeut) un compte administrateur. CLI uniquement.
 *
 *   php scripts/create-admin.php MATRICULE EMAIL MOT_DE_PASSE "Nom complet"
 *
 * Si le matricule existe deja, le compte est promu admin et son mot de
 * passe est reinitialise avec la valeur fournie.
 * Requiert les variables CLUBHUB_DB_* (voir .env.example).
 */
if (php_sapi_name() !== 'cli') {
    http_response_code(403);
    exit("Forbidden: CLI only\n");
}

require_once __DIR__ . '/../api/config/db.php';

$args = array_slice($argv, 1);
if (count($args) < 4) {
    fwrite(STDERR, "Usage: php scripts/create-admin.php MATRICULE EMAIL MOT_DE_PASSE \"Nom complet\"\n");
    exit(1);
}
[$matricule, $email, $password, $name] = $args;
$matricule = strtoupper(trim($matricule));
$email = strtolower(trim($email));
$name = trim($name);

if (!preg_match('/^[A-Z0-9]{2,20}$/', $matricule)) exit("Matricule invalide (2-20 caracteres alphanumeriques)\n");
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) exit("Email invalide\n");
if (strlen($password) < 6) exit("Mot de passe : 6 caracteres minimum\n");
if ($name === '') exit("Nom requis\n");

$avatar = strtoupper(substr(preg_split('/\s+/', $name)[0], 0, 2));
$hash = password_hash($password, PASSWORD_BCRYPT);

$pdo = db();
$stmt = $pdo->prepare('SELECT id FROM users WHERE matricule = ?');
$stmt->execute([$matricule]);
$existing = $stmt->fetchColumn();

if ($existing) {
    $pdo->prepare('UPDATE users SET email = ?, password_hash = ?, name = ?, role = "admin", is_active = 1 WHERE id = ?')
        ->execute([$email, $hash, $name, (int)$existing]);
    echo "Compte promu administrateur : $matricule\n";
} else {
    $pdo->prepare('INSERT INTO users (matricule, email, password_hash, name, avatar, role) VALUES (?,?,?,?,?,"admin")')
        ->execute([$matricule, $email, $hash, $name, $avatar]);
    echo "Administrateur cree : $matricule\n";
}
