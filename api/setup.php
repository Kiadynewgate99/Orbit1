<?php
/**
 * Orbit v1.0.0 - One-time setup script
 * Creates database and imports schema + seed
 */

// Script destructure : acces CLI uniquement, jamais depuis le web.
if (php_sapi_name() !== 'cli') {
    http_response_code(403);
    exit("Forbidden: CLI only\n");
}

$start = microtime(true);
$errors = [];

function info(string $msg): void {
    echo "[INFO] $msg\n";
}

function ok(string $msg): void {
    echo "[OK]   $msg\n";
}

function fail(string $msg): void {
    echo "[FAIL] $msg\n";
}

function load_env(string $path): array {
    if (!file_exists($path)) {
        throw new RuntimeException(".env file not found at $path");
    }
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    $env = [];
    foreach ($lines as $line) {
        if (strpos(trim($line), '#') === 0) continue;
        $parts = explode('=', $line, 2);
        if (count($parts) === 2) {
            $env[trim($parts[0])] = trim($parts[1]);
        }
    }
    return $env;
}

try {
    $root = __DIR__ . '/..';
    $env = load_env($root . '/.env');

    $host = $env['CLUBHUB_DB_HOST'] ?? 'localhost';
    $name = $env['CLUBHUB_DB_NAME'] ?? 'orbit';
    $user = $env['CLUBHUB_DB_USER'] ?? 'root';
    $pass = $env['CLUBHUB_DB_PASS'] ?? '';

    info("Connecting to MySQL at $host...");
    $dsn = "mysql:host=$host;charset=utf8mb4";
    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    ]);
    ok("Connected to MySQL");

    info("Creating database `$name` if not exists...");
    $pdo->exec("CREATE DATABASE IF NOT EXISTS `$name` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    ok("Database `$name` ready");

    info("Importing schema...");
    $schemaPath = $root . '/database/schema.sql';
    if (!file_exists($schemaPath)) {
        throw new RuntimeException("Missing schema.sql at $schemaPath");
    }
    $schema = file_get_contents($schemaPath);
    $pdo->exec("USE `$name`");
    $pdo->exec($schema);
    ok("Schema imported");

    // Aucune donnee de demonstration : seuls le schema, puis eventuellement
    // le premier administrateur (variables ORBIT_ADMIN_*), sont crees ici.
    $adminMatricule = getenv('ORBIT_ADMIN_MATRICULE') ?: '';
    $adminEmail = getenv('ORBIT_ADMIN_EMAIL') ?: '';
    $adminPassword = getenv('ORBIT_ADMIN_PASSWORD') ?: '';
    if ($adminMatricule !== '' && $adminEmail !== '' && $adminPassword !== '') {
        $name2 = getenv('ORBIT_ADMIN_NAME') ?: 'Administrateur';
        $avatar = strtoupper(substr(preg_split('/\s+/', $name2)[0], 0, 2));
        $stmt = $pdo->prepare('INSERT IGNORE INTO users (matricule, email, password_hash, name, avatar, role) VALUES (?,?,?,?,?,?)');
        $stmt->execute([
            strtoupper($adminMatricule), strtolower($adminEmail),
            password_hash($adminPassword, PASSWORD_BCRYPT), $name2, $avatar, 'admin',
        ]);
        ok("Admin created: " . strtoupper($adminMatricule));
    } else {
        info("No admin credentials in env (ORBIT_ADMIN_MATRICULE/EMAIL/PASSWORD): skipping.");
        info("Create one with: php scripts/create-admin.php MATRICULE EMAIL PASSWORD \"Nom complet\"");
    }

    $elapsed = round(microtime(true) - $start, 2);
    echo "\n";
    ok("Setup completed in {$elapsed}s");
    exit(0);

} catch (Throwable $e) {
    fail($e->getMessage());
    exit(1);
}
