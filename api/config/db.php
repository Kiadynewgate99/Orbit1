<?php
error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');

// =====================================================
// Production : utiliser variables d'environnement
// Dev local : remplir ci-dessous
// =====================================================
define('DB_HOST', getenv('CLUBHUB_DB_HOST') ?: (getenv('ORBIT_DB_HOST') ?: 'localhost'));
define('DB_NAME', getenv('CLUBHUB_DB_NAME') ?: (getenv('ORBIT_DB_NAME') ?: 'orbit'));
define('DB_USER', getenv('CLUBHUB_DB_USER') ?: (getenv('ORBIT_DB_USER') ?: 'root'));
define('DB_PASS', getenv('CLUBHUB_DB_PASS') !== false ? getenv('CLUBHUB_DB_PASS') : (getenv('ORBIT_DB_PASS') ?: ''));

// =====================================================
// JWT / Auth
// =====================================================
// Secret uniquement depuis l'environnement (aucun defaut connu). Non utilise
// actuellement (tokens opaques en BDD), reserve pour une future migration JWT.
define('JWT_SECRET', getenv('CLUBHUB_JWT_SECRET') ?: '');
define('TOKEN_TTL', 60 * 60 * 24); // 24h

// =====================================================
// CORS
// =====================================================
// Vide par defaut = meme origine uniquement (pas d'en-tetes CORS emis).
// En dev multi-origines, definir CLUBHUB_ALLOWED_ORIGIN=https://app.example.com
define('ALLOWED_ORIGIN', getenv('CLUBHUB_ALLOWED_ORIGIN') ?: (getenv('ORBIT_ALLOWED_ORIGIN') ?: ''));

// Secret partage pour les derivations (codes de presence).
// En production (ORBIT_ENV=production), CLUBHUB_JWT_SECRET est obligatoire.
function orbit_secret(): string {
    $secret = getenv('CLUBHUB_JWT_SECRET') ?: (getenv('ORBIT_JWT_SECRET') ?: '');
    if ($secret !== '') return $secret;
    if (getenv('ORBIT_ENV') === 'production') {
        throw new RuntimeException('CLUBHUB_JWT_SECRET requis en production');
    }
    return hash('sha256', DB_NAME . '|' . DB_USER . '|orbit-presence-dev');
}

// =====================================================
// Connexion PDO (singleton)
// =====================================================
function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', DB_HOST, DB_NAME);
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    }
    return $pdo;
}

// =====================================================
// Headers CORS + JSON
// =====================================================
function send_headers(): void {
    header('Content-Type: application/json; charset=utf-8');
    if (ALLOWED_ORIGIN !== '') {
        header('Access-Control-Allow-Origin: ' . ALLOWED_ORIGIN);
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization');
        header('Access-Control-Allow-Credentials: true');
        header('Vary: Origin');
    }
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

// =====================================================
// Helpers
// =====================================================
function json_out($data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_err(string $message, int $code = 400, array $extra = []): void {
    json_out(['ok' => false, 'error' => $message] + $extra, $code);
}

function json_ok($data = null, array $meta = [], int $code = 200): void {
    json_out(['ok' => true, 'data' => $data] + $meta, $code);
}

function input_json(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) return [];
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function get_int(string $key, int $default = 0): int {
    return isset($_GET[$key]) ? max(0, (int)$_GET[$key]) : $default;
}

function get_str(string $key, string $default = ''): string {
    return isset($_GET[$key]) ? trim((string)$_GET[$key]) : $default;
}

function audit(int $user_id, string $action, ?string $target_type = null, ?int $target_id = null, array $metadata = []): void {
    try {
        $stmt = db()->prepare('INSERT INTO audit_log (user_id, action, target_type, target_id, ip, user_agent, metadata) VALUES (?,?,?,?,?,?,?)');
        $stmt->execute([
            $user_id,
            $action,
            $target_type,
            $target_id,
            $_SERVER['REMOTE_ADDR'] ?? null,
            substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 255),
            $metadata ? json_encode($metadata) : null,
        ]);
    } catch (Exception $e) {
        // ne pas casser la requete si l'audit echoue
        error_log('audit_log error: ' . $e->getMessage());
    }
}
