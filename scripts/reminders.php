<?php
/**
 * Orbit - rappels de presence (tache planifiee, CLI uniquement).
 *
 *   php scripts/reminders.php
 *
 * 1. Notifie les inscrits des evenements de demain (une seule fois par
 *    evenement et par personne : deduplication sur le marqueur #{id}).
 * 2. Passe en "absent" les inscrits des evenements passes restes "registered".
 *
 * Cron conseille : 0 18 * * * php /chemin/vers/Orbit1/scripts/reminders.php
 * Requiert les memes variables CLUBHUB_DB_* que l'API.
 */
if (php_sapi_name() !== 'cli') {
    http_response_code(403);
    exit("Forbidden: CLI only\n");
}

require_once __DIR__ . '/../api/config/db.php';
require_once __DIR__ . '/../api/mail.php';

// Verrou anti-double-execution (plusieurs lancements cron ne doivent pas doubler les envois)
$lockFh = fopen(__DIR__ . '/reminders.lock', 'c');
if ($lockFh === false || !flock($lockFh, LOCK_EX | LOCK_NB)) {
    echo "Une autre instance des rappels est deja en cours.
";
    exit(0);
}

$pdo = db();
$sent = 0;
$absents = 0;

// 1) Rappels J-1
$stmt = $pdo->prepare(
    "SELECT e.id, e.title, e.date, e.time, p.user_id, u.email, u.accessibility
     FROM events e JOIN presences p ON p.event_id = e.id
     JOIN users u ON u.id = p.user_id
     WHERE e.date = DATE_ADD(CURDATE(), INTERVAL 1 DAY)
       AND p.status IN ('registered','present')"
);
$stmt->execute();
$rows = $stmt->fetchAll();

// Deduplication exacte par evenement, filtree en PHP sur le marqueur #{id}.
$ins = $pdo->prepare("INSERT INTO notifications (user_id, kind, icon, title, message, link)
                      VALUES (?, 'reminder', '◷', ?, ?, 'agenda.html')");
foreach ($rows as $r) {
    $marker = '%' . '#{' . $r['id'] . '}' . '%';
    $chk = $pdo->prepare("SELECT 1 FROM notifications WHERE user_id = ? AND kind = 'reminder' AND message LIKE ?");
    $chk->execute([$r['user_id'], $marker]);
    if ($chk->fetchColumn()) continue;

    $when = date('d/m', strtotime($r['date'])) . ' a ' . substr($r['time'], 0, 5);
    $msg = "L'evenement #{" . $r['id'] . "} '" . $r['title'] . "' commence demain ($when).";
    $ins->execute([$r['user_id'], 'Rappel : ' . $r['title'], $msg]);
    $sent++;

    // Email en plus de la notification in-app, sauf si l'utilisateur a coupe les emails
    $prefs = $r['accessibility'] ? json_decode($r['accessibility'], true) : null;
    $emailEnabled = !is_array($prefs) || ($prefs['email'] ?? true) !== false;
    if ($emailEnabled && !empty($r['email'])) {
        mail_send($r['email'], 'Orbit - Rappel : ' . $r['title'], $msg . "\n\nVos evenements : agenda.html");
    }
}

// 2) Absents des evenements passes
$upd = $pdo->prepare(
    "UPDATE presences p JOIN events e ON e.id = p.event_id
     SET p.status = 'absent'
     WHERE e.date < CURDATE() AND p.status = 'registered'"
);
$upd->execute();
$absents = $upd->rowCount();

if ($absents > 0) {
    $pdo->exec("UPDATE events e SET registered = (
        SELECT COUNT(*) FROM presences WHERE event_id = e.id AND status IN ('registered','present')
    )");
}

// 3) Anonymisation RGPD : etudiants sans connexion depuis 3 ans
$anon = $pdo->prepare(
    "UPDATE users
     SET email = CONCAT('anonymized-', id, '@deleted.local'),
         name = 'Utilisateur anonymise', avatar_url = NULL, avatar = '??',
         filiere = NULL, niveau = NULL, hobbies = NULL, accessibility = NULL, points = 0, is_active = 0
     WHERE role = 'student' AND is_active = 1
       AND COALESCE(last_login_at, created_at) < DATE_SUB(NOW(), INTERVAL 3 YEAR)"
);
$anon->execute();
$anonymized = $anon->rowCount();
if ($anonymized > 0) {
    $pdo->exec("DELETE at FROM auth_tokens at JOIN users u ON u.id = at.user_id WHERE u.email LIKE 'anonymized-%@deleted.local'");
}

echo "Rappels envoyes: $sent ; absences marquees: $absents ; comptes anonymises: $anonymized\n";
