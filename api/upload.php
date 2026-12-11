<?php
/**
 * Orbit - POST /api/upload.php  (multipart: file, type, id)
 * Types autorises : "user" (avatar de soi-meme, admin pour autrui),
 *                   "club" (admin ou manager du club concerne).
 * Extensions images uniquement, nom de fichier genere cote serveur :
 * aucun nom/extension client n'est reutilise tel quel.
 */
require_once __DIR__ . '/config/db.php';
require_once __DIR__ . '/auth.php';

send_headers();
if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_err('Method not allowed', 405);

$user = require_auth();

$type = isset($_POST['type']) ? trim($_POST['type']) : 'user';
$id = isset($_POST['id']) ? (int)$_POST['id'] : 0;

if (!in_array($type, ['user', 'club'], true)) json_err('Type invalide', 422);
if ($id <= 0) json_err('ID requis', 422);

if ($type === 'user' && (int)$user['id'] !== $id && $user['role'] !== 'admin') {
    json_err('Forbidden', 403);
}
if ($type === 'club') {
    if ($user['role'] === 'manager' && (int)$user['managed_club_id'] !== $id) {
        json_err('Forbidden', 403);
    }
    if ($user['role'] === 'student') json_err('Forbidden', 403);
}

if (empty($_FILES['file']) || ($_FILES['file']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
    json_err('Upload failed', 400);
}
if (($_FILES['file']['size'] ?? 0) > 5 * 1024 * 1024) json_err('Fichier trop volumineux (5 Mo max)', 422);

$info = @getimagesize($_FILES['file']['tmp_name']);
$mimeMap = [
    'image/jpeg' => 'jpg',
    'image/png'  => 'png',
    'image/webp' => 'webp',
    'image/gif'  => 'gif',
];
if (!$info || !isset($mimeMap[$info['mime']])) json_err('Type de fichier non autorise (images jpg/png/webp/gif)', 422);
$ext = $mimeMap[$info['mime']];

$dirName = $type === 'club' ? 'clubs' : 'users';
$uploadDir = __DIR__ . '/../uploads/' . $dirName . '/';
if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);

$filename = $id . '_' . bin2hex(random_bytes(8)) . '.' . $ext;
$destination = $uploadDir . $filename;

if (!move_uploaded_file($_FILES['file']['tmp_name'], $destination)) {
    json_err('Upload failed', 500);
}
chmod($destination, 0644);

$url = '/uploads/' . $dirName . '/' . $filename;
// Supprime l'ancien fichier remplace (evite les orphelins dans uploads/)
$oldStmt = db()->prepare($type === 'user' ? 'SELECT avatar_url FROM users WHERE id = ?' : 'SELECT logo FROM clubs WHERE id = ?');
$oldStmt->execute([$id]);
$oldUrl = (string)($oldStmt->fetchColumn() ?: '');
if (str_starts_with($oldUrl, '/uploads/')) {
    $oldPath = realpath(__DIR__ . '/..' . $oldUrl);
    $uploadsRoot = realpath(__DIR__ . '/../uploads');
    if ($oldPath && $uploadsRoot && str_starts_with($oldPath, $uploadsRoot) && is_file($oldPath)) {
        @unlink($oldPath);
    }
}
if ($type === 'user') {
    db()->prepare('UPDATE users SET avatar_url = ? WHERE id = ?')->execute([$url, $id]);
} else {
    db()->prepare('UPDATE clubs SET logo = ? WHERE id = ?')->execute([$url, $id]);
}

audit((int)$user['id'], 'UPLOAD', $type, $id, ['file' => $filename]);

json_ok(['path' => $filename, 'url' => $url]);
