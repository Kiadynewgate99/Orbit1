<?php
/**
 * Orbit - envoi d'emails.
 * Si ORBIT_SMTP_HOST est defini : SMTP direct (plain/STARTTLS/SSL selon
 * ORBIT_SMTP_SECURE), AUTH LOGIN si ORBIT_SMTP_USER est fourni.
 * Sinon : fonction mail() de PHP (dev local uniquement).
 * Variables : ORBIT_SMTP_HOST, ORBIT_SMTP_PORT (587), ORBIT_SMTP_USER,
 *             ORBIT_SMTP_PASS, ORBIT_SMTP_SECURE (tls|ssl|none, defaut tls),
 *             ORBIT_SMTP_FROM (defaut no-reply@orbit.local)
 */
function mail_send(string $to, string $subject, string $body): bool {
    $host = getenv('ORBIT_SMTP_HOST') ?: '';
    $from = getenv('ORBIT_SMTP_FROM') ?: 'no-reply@orbit.local';

    if ($host === '') {
        return @mail($to, mb_encode_mimeheader($subject, 'UTF-8'), $body,
            "From: Orbit <$from>\r\nContent-Type: text/plain; charset=UTF-8");
    }

    $port = (int)(getenv('ORBIT_SMTP_PORT') ?: 587);
    $secure = strtolower(getenv('ORBIT_SMTP_SECURE') ?: 'tls');
    $user = getenv('ORBIT_SMTP_USER') ?: '';
    $pass = getenv('ORBIT_SMTP_PASS') ?: '';

    $remote = ($secure === 'ssl' ? 'ssl://' : 'tcp://') . $host;
    $sock = @stream_socket_client("$remote:$port", $errno, $errstr, 10);
    if (!$sock) {
        error_log("SMTP connect failed ($host:$port): $errstr");
        return false;
    }
    stream_set_timeout($sock, 15);

    $read = function () use ($sock): string {
        $resp = '';
        while (($line = fgets($sock, 515)) !== false) {
            $resp .= $line;
            if (isset($line[3]) && $line[3] === ' ') break;
        }
        return $resp;
    };
    $cmd = function (string $c) use ($sock, $read): string {
        fwrite($sock, $c . "\r\n");
        return $read();
    };

    try {
        $read(); // banniere
        $cmd('EHLO orbit.local');
        if ($secure === 'tls') {
            $r = $cmd('STARTTLS');
            if (!str_contains($r, '220')) throw new RuntimeException('STARTTLS refuse');
            if (!stream_socket_enable_crypto($sock, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                throw new RuntimeException('STARTTLS crypto impossible');
            }
            $cmd('EHLO orbit.local');
        }
        if ($user !== '') {
            $cmd('AUTH LOGIN');
            $cmd(base64_encode($user));
            $r = $cmd(base64_encode($pass));
            if (!str_contains($r, '235')) throw new RuntimeException('AUTH SMTP refuse');
        }
        $r = $cmd("MAIL FROM:<$from>");
        if (!str_contains($r, '250')) throw new RuntimeException('MAIL FROM refuse');
        $r = $cmd("RCPT TO:<$to>");
        if (!str_contains($r, '250')) throw new RuntimeException('RCPT TO refuse');
        $cmd('DATA');
        $headers = "From: Orbit <$from>\r\nTo: <$to>\r\nSubject: " . mb_encode_mimeheader($subject, 'UTF-8')
            . "\r\nContent-Type: text/plain; charset=UTF-8\r\nMIME-Version: 1.0\r\n\r\n";
        $data = preg_replace('/^\./m', '..', str_replace("\n", "\r\n", $body));
        fwrite($sock, $headers . $data . "\r\n.\r\n");
        $r = $read();
        $cmd('QUIT');
        fclose($sock);
        if (!str_contains($r, '250')) throw new RuntimeException('DATA refuse');
        return true;
    } catch (Throwable $e) {
        error_log('SMTP error: ' . $e->getMessage());
        @fclose($sock);
        return false;
    }
}
