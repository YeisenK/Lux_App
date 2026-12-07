<?php
declare(strict_types=1);

namespace Lux;

/** Utilidades HTTP: petición, respuesta JSON, CORS y CSRF. */
final class Http
{
    /** @var list<callable> */
    private static array $deferred = [];
    private static ?string $rawBody = null;

    public static function method(): string
    {
        return strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    }

    /** Ruta sin consulta, sin el prefijo /api y sin barra final. */
    public static function path(): string
    {
        $p = (string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
        $p = rawurldecode($p);
        if ($p === '/api' || str_starts_with($p, '/api/')) {
            $p = substr($p, 4);
        }
        $p = '/' . trim($p, '/');
        return $p;
    }

    public static function host(): string
    {
        $h = strtolower((string) ($_SERVER['HTTP_HOST'] ?? 'localhost'));
        return preg_replace('/:\d+$/', '', $h) ?? $h;
    }

    public static function isLocalhost(): bool
    {
        return in_array(self::host(), ['localhost', '127.0.0.1', '[::1]'], true);
    }

    public static function isHttps(): bool
    {
        return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
    }

    public static function cookieSecure(): bool
    {
        $c = Config::get('cookie_secure');
        return $c === null ? !self::isLocalhost() : (bool) $c;
    }

    public static function ip(): string
    {
        $hdr = Config::get('ip_header');
        if (is_string($hdr) && $hdr !== '' && !empty($_SERVER[$hdr])) {
            $v = trim(explode(',', (string) $_SERVER[$hdr])[0]);
            if (filter_var($v, FILTER_VALIDATE_IP)) {
                return $v;
            }
        }
        return (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
    }

    public static function userAgent(): string
    {
        return substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255);
    }

    /** @return list<string> */
    public static function allowedOrigins(): array
    {
        $list = (array) Config::get('allowed_origins', []);
        $app = (string) Config::get('app_url', '');
        if ($app !== '') {
            $list[] = $app;
        }
        $out = [];
        foreach ($list as $o) {
            $n = self::originOf((string) $o);
            if ($n !== null) {
                $out[$n] = true;
            }
        }
        return array_keys($out);
    }

    /** Normaliza una URL u origen a `esquema://host[:puerto]`. */
    public static function originOf(string $url): ?string
    {
        $p = parse_url(trim($url));
        if (!$p || empty($p['scheme']) || empty($p['host'])) {
            return null;
        }
        return strtolower($p['scheme']) . '://' . strtolower($p['host']) . (isset($p['port']) ? ':' . $p['port'] : '');
    }

    /** Cabeceras de seguridad, CORS y CSRF. Responde ya a los OPTIONS. */
    public static function guard(): void
    {
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: no-referrer');
        header('X-Frame-Options: DENY');

        $origin = isset($_SERVER['HTTP_ORIGIN']) ? (string) $_SERVER['HTTP_ORIGIN'] : null;
        $allowed = self::allowedOrigins();
        $originOk = $origin !== null && in_array(self::originOf($origin) ?? '', $allowed, true);
        header('Vary: Origin');
        if ($originOk) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Access-Control-Allow-Credentials: true');
        }

        $method = self::method();
        if ($method === 'OPTIONS') {
            if ($originOk) {
                header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
                header('Access-Control-Allow-Headers: Content-Type, X-Lux');
                header('Access-Control-Max-Age: 600');
            }
            http_response_code(204);
            exit;
        }
        if (in_array($method, ['GET', 'HEAD'], true)) {
            return;
        }
        // CSRF: cabecera propia obligatoria y origen permitido (Origin o, en su defecto, Referer).
        if (($_SERVER['HTTP_X_LUX'] ?? '') !== '1') {
            throw new ApiError(403, 'csrf', 'Falta la cabecera de seguridad X-Lux.');
        }
        if ($origin !== null) {
            if (!$originOk) {
                throw new ApiError(403, 'csrf', 'Origen no permitido.');
            }
        } else {
            $ref = isset($_SERVER['HTTP_REFERER']) ? self::originOf((string) $_SERVER['HTTP_REFERER']) : null;
            if ($ref === null || !in_array($ref, $allowed, true)) {
                throw new ApiError(403, 'csrf', 'Origen no permitido.');
            }
        }
    }

    public static function raw(?int $max = null): string
    {
        if (self::$rawBody !== null) {
            return self::$rawBody;
        }
        $max ??= (int) Config::get('limits.body_bytes');
        $len = isset($_SERVER['CONTENT_LENGTH']) ? (int) $_SERVER['CONTENT_LENGTH'] : 0;
        if ($len > $max) {
            throw new ApiError(413, 'payload_too_large', 'La petición es demasiado grande.');
        }
        $fh = fopen('php://input', 'rb');
        $data = $fh ? (string) stream_get_contents($fh, $max + 1) : '';
        if ($fh) {
            fclose($fh);
        }
        if (strlen($data) > $max) {
            throw new ApiError(413, 'payload_too_large', 'La petición es demasiado grande.');
        }
        return self::$rawBody = $data;
    }

    /**
     * Cuerpo JSON. Con $assoc=true devuelve array asociativo; con false, objetos stdClass
     * (necesario en sincronización para distinguir `{}` de `[]`).
     */
    public static function body(bool $assoc = true, ?int $max = null): mixed
    {
        $raw = self::raw($max);
        if (trim($raw) === '') {
            return $assoc ? [] : new \stdClass();
        }
        try {
            $v = json_decode($raw, $assoc, 64, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new ApiError(400, 'invalid_json', 'El cuerpo no es un JSON válido.');
        }
        if ($assoc ? (!is_array($v) || ($v !== [] && array_is_list($v))) : !($v instanceof \stdClass)) {
            throw new ApiError(400, 'invalid_json', 'El cuerpo debe ser un objeto JSON.');
        }
        return $v;
    }

    /** @param array<string,string> $headers */
    public static function send(int $status, mixed $data = null, array $headers = []): void
    {
        http_response_code($status);
        foreach ($headers as $k => $v) {
            header("$k: $v");
        }
        if ($status === 204 || $data === null) {
            header_remove('Content-Type');
            return;
        }
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PARTIAL_OUTPUT_ON_ERROR);
    }

    public static function error(ApiError $e): void
    {
        if (!headers_sent()) {
            header('Content-Type: application/json; charset=utf-8');
        }
        self::send($e->status, ['error' => $e->errorCode, 'message' => $e->getMessage()] + $e->extra, $e->headers);
    }

    /** Tareas que se ejecutan tras enviar la respuesta (p. ej. el envío de correo). */
    public static function defer(callable $fn): void
    {
        self::$deferred[] = $fn;
    }

    public static function finish(): void
    {
        if (!self::$deferred) {
            return;
        }
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        } elseif (function_exists('litespeed_finish_request')) {
            litespeed_finish_request();
        }
        foreach (self::$deferred as $fn) {
            try {
                $fn();
            } catch (\Throwable $e) {
                Log::error('Tarea diferida fallida', $e);
            }
        }
        self::$deferred = [];
    }
}
