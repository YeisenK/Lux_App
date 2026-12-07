<?php
declare(strict_types=1);

namespace Lux;

/**
 * Envío de correo sin dependencias.
 *  - driver «smtp»: SMTP hecho a mano con stream_socket_client (SSL directo, STARTTLS o sin cifrar).
 *  - driver «file»: escribe cada correo en un directorio (.eml y .json) para desarrollo y pruebas.
 */
final class Mailer
{
    public static function send(string $to, string $subject, string $text, string $html): void
    {
        $to = self::clean($to);
        $from = self::clean((string) Config::get('mail.from'));
        $fromName = self::clean((string) Config::get('mail.from_name', 'Lux'));
        $raw = self::build($from, $fromName, $to, self::clean($subject), $text, $html);
        $driver = (string) Config::get('mail.driver', 'smtp');
        if ($driver === 'file') {
            self::toFile($to, $subject, $text, $html, $raw);
            return;
        }
        self::smtp($from, $to, $raw);
    }

    /** Elimina saltos de línea (evita la inyección de cabeceras). */
    private static function clean(string $s): string
    {
        return trim(str_replace(["\r", "\n", "\0"], ' ', $s));
    }

    private static function encodeHeader(string $s): string
    {
        return preg_match('/^[\x20-\x7E]*$/', $s) ? $s : '=?UTF-8?B?' . base64_encode($s) . '?=';
    }

    public static function build(string $from, string $fromName, string $to, string $subject, string $text, string $html): string
    {
        $boundary = 'lux_' . bin2hex(random_bytes(12));
        $domain = substr(strrchr($from, '@') ?: '@localhost', 1);
        $fromHdr = $fromName !== '' ? self::encodeHeader($fromName) . " <$from>" : $from;
        $h = [
            "From: $fromHdr",
            "To: $to",
            'Subject: ' . self::encodeHeader($subject),
            'Date: ' . gmdate('D, d M Y H:i:s') . ' +0000',
            'Message-ID: <' . bin2hex(random_bytes(12)) . "@$domain>",
            'MIME-Version: 1.0',
            "Content-Type: multipart/alternative; boundary=\"$boundary\"",
            'Auto-Submitted: auto-generated',
        ];
        $part = static fn (string $type, string $body): string =>
            "--$boundary\r\nContent-Type: $type; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($body), 76, "\r\n");
        return implode("\r\n", $h) . "\r\n\r\n" . $part('text/plain', $text) . $part('text/html', $html) . "--$boundary--\r\n";
    }

    private static function toFile(string $to, string $subject, string $text, string $html, string $raw): void
    {
        $dir = Config::path((string) Config::get('mail.dir')) ?? throw new \RuntimeException('Falta mail.dir para el modo «file»');
        if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
            throw new \RuntimeException("No se pudo crear $dir");
        }
        $t = microtime(true);
        $base = $dir . '/' . gmdate('Ymd-His', (int) $t) . sprintf('-%06d-', (int) (($t - floor($t)) * 1e6)) . bin2hex(random_bytes(3));
        file_put_contents($base . '.eml', $raw);
        // El .json se escribe el último: su aparición indica que el correo está completo.
        file_put_contents($base . '.json', json_encode(
            ['to' => $to, 'subject' => $subject, 'text' => $text, 'html' => $html],
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT
        ));
    }

    // ---------- SMTP ----------

    /** @param resource $fp */
    private static function read($fp): array
    {
        $lines = [];
        $code = 0;
        while (($l = fgets($fp, 1024)) !== false) {
            $lines[] = rtrim($l);
            $code = (int) substr($l, 0, 3);
            if (strlen($l) < 4 || $l[3] !== '-') {
                break;
            }
        }
        if (!$lines) {
            throw new \RuntimeException('SMTP: sin respuesta del servidor');
        }
        return [$code, implode("\n", $lines)];
    }

    /** @param resource $fp */
    private static function cmd($fp, ?string $line, array $ok): string
    {
        if ($line !== null) {
            fwrite($fp, $line . "\r\n");
        }
        [$code, $msg] = self::read($fp);
        if (!in_array($code, $ok, true)) {
            // No se registra $line (puede contener credenciales).
            throw new \RuntimeException("SMTP: respuesta inesperada $code: " . substr($msg, 0, 200));
        }
        return $msg;
    }

    private static function smtp(string $from, string $to, string $raw): void
    {
        $host = (string) Config::get('mail.smtp_host');
        $port = (int) Config::get('mail.smtp_port');
        $secure = (string) Config::get('mail.smtp_secure', 'ssl');
        $timeout = (float) Config::get('mail.smtp_timeout', 15);
        if ($host === '') {
            throw new \RuntimeException('SMTP: falta mail.smtp_host');
        }
        $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $host]]);
        $remote = ($secure === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . $port;
        $fp = @stream_socket_client($remote, $errno, $errstr, $timeout, STREAM_CLIENT_CONNECT, $ctx);
        if (!$fp) {
            throw new \RuntimeException("SMTP: no se pudo conectar a $remote ($errno $errstr)");
        }
        stream_set_timeout($fp, (int) $timeout);
        try {
            self::cmd($fp, null, [220]);
            // Nombre del EHLO a partir de app_url (configuración), no de la cabecera Host que manda el cliente.
            $ehloName = preg_replace('/[^A-Za-z0-9.-]/', '', (string) parse_url((string) Config::get('app_url'), PHP_URL_HOST)) ?: 'localhost';
            $caps = self::cmd($fp, "EHLO $ehloName", [250]);
            if ($secure === 'tls') {
                self::cmd($fp, 'STARTTLS', [220]);
                if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                    throw new \RuntimeException('SMTP: falló STARTTLS');
                }
                $caps = self::cmd($fp, "EHLO $ehloName", [250]);
            }
            $user = (string) Config::get('mail.smtp_user');
            if ($user !== '') {
                $pass = (string) Config::get('mail.smtp_pass');
                if (stripos($caps, 'LOGIN') !== false) {
                    self::cmd($fp, 'AUTH LOGIN', [334]);
                    self::cmd($fp, base64_encode($user), [334]);
                    self::cmd($fp, base64_encode($pass), [235]);
                } else {
                    self::cmd($fp, 'AUTH PLAIN ' . base64_encode("\0$user\0$pass"), [235]);
                }
            }
            self::cmd($fp, "MAIL FROM:<$from>", [250]);
            self::cmd($fp, "RCPT TO:<$to>", [250, 251]);
            self::cmd($fp, 'DATA', [354]);
            // Relleno de puntos (dot-stuffing) y fin de datos.
            $body = preg_replace('/^\./m', '..', str_replace(["\r\n", "\r"], "\n", $raw));
            $body = str_replace("\n", "\r\n", (string) $body);
            fwrite($fp, rtrim($body, "\r\n") . "\r\n.\r\n");
            self::cmd($fp, null, [250]);
            @fwrite($fp, "QUIT\r\n");
        } finally {
            @fclose($fp);
        }
    }
}
