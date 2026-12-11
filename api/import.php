<?php
/**
 * Orbit - POST /api/import.php (multipart: file, type)
 * type=clubs : CSV slug auto, en-tete ignore. Colonnes: name, category, short_desc, president
 * type=users : CSV, en-tete ignore. Colonnes: matricule, name, email, filiere, niveau[, password]
 *              Sans colonne mot de passe, un mot de passe aleatoire est genere
 *              (compte cree mais non connectable avant reinitialisation par un admin).
 * clubs = admin uniquement ; users = admin ou manager.
 */
require_once __DIR__ . '/config/db.php';
require_once __DIR__ . '/auth.php';

send_headers();
if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_err('Method not allowed', 405);

$user = require_auth();
$type = isset($_POST['type']) ? trim($_POST['type']) : 'clubs';

if (!in_array($type, ['clubs', 'users'], true)) json_err('Type invalide', 422);
if ($type === 'clubs' && $user['role'] !== 'admin') json_err('Forbidden', 403);
if ($type === 'users' && !in_array($user['role'], ['admin', 'manager'], true)) json_err('Forbidden', 403);

if (empty($_FILES['file']) || ($_FILES['file']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
    json_err('No file uploaded', 400);
}
if (($_FILES['file']['size'] ?? 0) > 5 * 1024 * 1024) json_err('Fichier trop volumineux (5 Mo max)', 422);

$imported = 0;
$errors = [];
$handle = fopen($_FILES['file']['tmp_name'], 'r');
if ($handle === false) json_err('Fichier illisible', 400);

fgetcsv($handle); // en-tete
$line = 1;
while (($row = fgetcsv($handle)) !== false) {
    $line++;
    if (count($row) < 2 || trim($row[0]) === '') continue;

    try {
        if ($type === 'clubs') {
            [$name, $category, $short_desc, $president] = array_pad($row, 4, '');
            $name = trim($name);
            if ($name === '') { $errors[] = "Ligne $line : nom manquant"; continue; }
            $slug = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($name)), '-');
            if ($slug === '') { $errors[] = "Ligne $line : nom invalide"; continue; }
            $slug .= '-' . substr(bin2hex(random_bytes(3)), 0, 4);
            db()->prepare('INSERT INTO clubs (slug, name, category, short_desc, president, status, created_by) VALUES (?,?,?,?,?,?,?)')
                ->execute([$slug, $name, trim($category) ?: 'culture', trim($short_desc), trim($president), 'active', (int)$user['id']]);
            $imported++;
        } else {
            [$matricule, $name, $email, $filiere, $niveau, $password] = array_pad($row, 6, '');
            $matricule = strtoupper(trim($matricule));
            $name = trim($name);
            $email = strtolower(trim($email));
            if (!preg_match('/^[A-Z0-9]{2,10}$/', $matricule) || $name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $errors[] = "Ligne $line : donnees invalides";
                continue;
            }
            $hash = password_hash(trim($password) !== '' ? trim($password) : bin2hex(random_bytes(16)), PASSWORD_BCRYPT);
            $avatar = strtoupper(substr(preg_split('/\s+/', $name)[0], 0, 2));
            db()->prepare('INSERT INTO users (matricule, email, password_hash, name, avatar, role, filiere, niveau) VALUES (?,?,?,?,?,?,?,?)')
                ->execute([$matricule, $email, $hash, $name, $avatar, 'student', trim($filiere) ?: null, trim($niveau) ?: null]);
            $imported++;
        }
    } catch (Throwable $e) {
        // Message generique au client (doublons inclus), detail en log serveur
        error_log('import line ' . $line . ': ' . $e->getMessage());
        $errors[] = "Ligne $line : import echoue (doublon ou donnees invalides)";
    }
}
fclose($handle);

audit((int)$user['id'], 'IMPORT_CSV', $type, 0, ['imported' => $imported, 'errors' => count($errors)]);

json_ok(['imported' => $imported, 'errors' => $errors]);
