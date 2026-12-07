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
        // Quita todo hasta el segmento «/api» (vale para /api/… y para una subcarpeta como /lux/api/…).
        $p = preg_replace('#^(?:/[^/]+)*?/api(?=/|$)#', '', $p, 1) ?? $p;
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

    /** ¿La petición llega por la interfaz de loopback? (REMOTE_ADDR no se puede falsificar como el Host). */
    public static function isLoopbackPeer(): bool
    {
        $r = self::normalizeIp((string) ($_SERVER['REMOTE_ADDR'] ?? ''));
        return $r === '::1' || str_starts_with($r, '127.');
    }

    /**
     * `cookie_secure` null = automático: Secure siempre, salvo en el localhost de desarrollo.
     * El Host lo controla el cliente, así que además se exige que la conexión venga de loopback.
     */
    public static function cookieSecure(): bool
    {
        $c = Config::get('cookie_secure');
        return $c === null ? !(self::isLocalhost() && self::isLoopbackPeer()) : (bool) $c;
    }

    /** Quita el prefijo IPv4 mapeado en IPv6 (::ffff:1.2.3.4 → 1.2.3.4). */
    public static function normalizeIp(string $ip): string
    {
        $ip = trim($ip);
        if (stripos($ip, '::ffff:') === 0 && filter_var(substr($ip, 7), FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
            return substr($ip, 7);
        }
        return $ip;
    }

    /**
     * IP del cliente. Solo se lee `ip_header` si la conexión viene de un proxy de `trusted_proxies`.
     * En listas (X-Forwarded-For) se recorre de derecha a izquierda saltando los proxies de confianza:
     * las entradas de la izquierda las escribe el cliente y no son fiables.
     */
    public static function ip(): string
    {
        $hdr = Config::get('ip_header');
        $remote = self::normalizeIp((string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'));
        if (!is_string($hdr) || $hdr === '' || empty($_SERVER[$hdr]) || !self::fromTrustedProxy($remote)) {
            return $remote;
        }
        $parts = array_reverse(explode(',', (string) $_SERVER[$hdr]));
        foreach ($parts as $i => $v) {
            $v = self::normalizeIp($v);
            if (!filter_var($v, FILTER_VALIDATE_IP)) {
                return $remote; // una entrada mal formada: no se sigue confiando en la cadena
            }
            if ($i < count($parts) - 1 && self::fromTrustedProxy($v)) {
                continue; // otro proxy de confianza en la cadena
            }
            return $v;
        }
        return $remote;
    }

    /** Clave del limitador por IP: la IPv4 completa o el prefijo /64 de una IPv6 (cada cliente suele tener un /64 entero). */
    public static function ipKey(): string
    {
        $ip = self::ip();
        $bin = @inet_pton($ip);
        if ($bin === false || strlen($bin) !== 16) {
            return $ip;
        }
        return (string) inet_ntop(substr($bin, 0, 8) . str_repeat("\0", 8)) . '/64';
    }

    /** Rangos publicados por Cloudflare (https://www.cloudflare.com/ips/). */
    public const CLOUDFLARE = [
        '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18',
        '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13',
        '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
        '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32',
    ];

    /**
     * ¿La conexión viene de un proxy de confianza? Sin `trusted_proxies`, no (no se cree a ninguna cabecera).
     * `['*']` confía en cualquiera: solo si el servidor es inaccesible sin pasar por el proxy.
     */
    public static function fromTrustedProxy(string $remote): bool
    {
        $list = Config::get('trusted_proxies') ?? [];
        if (!is_array($list) || $list === []) {
            return false;
        }
        if (in_array('*', $list, true)) {
            return true;
        }
        $ranges = [];
        foreach ($list as $r) {
            if ($r === 'cloudflare') {
                array_push($ranges, ...self::CLOUDFLARE);
            } elseif (is_string($r)) {
                $ranges[] = $r;
            }
        }
        foreach ($ranges as $cidr) {
            if (self::inCidr($remote, $cidr)) {
                return true;
            }
        }
        return false;
    }

    public static function inCidr(string $ip, string $cidr): bool
    {
        [$net, $bits] = array_pad(explode('/', trim($cidr), 2), 2, null);
        $a = @inet_pton(self::normalizeIp($ip));
        $b = @inet_pton((string) $net);
        if ($a === false || $b === false || strlen($a) !== strlen($b)) {
            return false;
        }
        $bits = $bits === null ? strlen($a) * 8 : max(0, min(strlen($a) * 8, (int) $bits));
        $bytes = intdiv($bits, 8);
        if (strncmp($a, $b, $bytes) !== 0) {
            return false;
        }
        $rest = $bits % 8;
        if ($rest === 0) {
            return true;
        }
        $mask = (0xFF << (8 - $rest)) & 0xFF;
        return (ord($a[$bytes]) & $mask) === (ord($b[$bytes]) & $mask);
    }

    /** User-Agent en ASCII imprimible (bytes no UTF-8 romperían el INSERT en MySQL estricto) y como mucho 255. */
    public static function userAgent(): string
    {
        $ua = preg_replace('/[^\x20-\x7E]/', '?', (string) ($_SERVER['HTTP_USER_AGENT'] ?? '')) ?? '';
        return substr($ua, 0, 255);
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

    /** Orígenes de la app nativa (Capacitor sirve la web desde https://localhost en Android). */
    public static function nativeOrigins(): array
    {
        $out = [];
        foreach ((array) Config::get('native_origins', []) as $o) {
            $n = self::originOf((string) $o);
            if ($n !== null) {
                $out[$n] = true;
            }
        }
        return array_keys($out);
    }

    /**
     * ¿Petición de la app nativa? `X-Lux-Client: android` y, si hay Origin, que sea uno de `native_origins`.
     * Un navegador siempre manda Origin en un POST, así que ninguna página web puede hacerse pasar por la app.
     */
    public static function isNativeClient(): bool
    {
        if (strtolower(trim((string) ($_SERVER['HTTP_X_LUX_CLIENT'] ?? ''))) !== 'android') {
            return false;
        }
        if (!isset($_SERVER['HTTP_ORIGIN'])) {
            return true;
        }
        $o = self::originOf((string) $_SERVER['HTTP_ORIGIN']);
        return $o !== null && in_array($o, self::nativeOrigins(), true);
    }

    /** Cabeceras de seguridad, CORS y CSRF. Responde ya a los OPTIONS. */
    public static function guard(): void
    {
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: no-referrer');
        header('X-Frame-Options: DENY');
        // Por si el servidor no aplica las cabeceras del .htaccess: la API solo devuelve JSON.
        header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");

        $origin = isset($_SERVER['HTTP_ORIGIN']) ? (string) $_SERVER['HTTP_ORIGIN'] : null;
        $allowed = self::allowedOrigins();
        $normOrigin = $origin !== null ? self::originOf($origin) : null;
        $originOk = $normOrigin !== null && in_array($normOrigin, $allowed, true);
        // La app nativa: CORS sin credenciales (no hay cookies que enviar; se autentica con Bearer).
        $nativeOrigin = !$originOk && $normOrigin !== null && in_array($normOrigin, self::nativeOrigins(), true);
        header('Vary: Origin');
        if ($originOk) {
            // Se devuelve el origen normalizado de la lista, nunca el texto tal cual lo mandó el cliente.
            header('Access-Control-Allow-Origin: ' . $normOrigin);
            header('Access-Control-Allow-Credentials: true');
        } elseif ($nativeOrigin) {
            header('Access-Control-Allow-Origin: ' . $normOrigin);
            header('Access-Control-Expose-Headers: Retry-After');
        }

        $method = self::method();
        if ($method === 'OPTIONS') {
            if ($originOk) {
                header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
                header('Access-Control-Allow-Headers: Content-Type, X-Lux');
                header('Access-Control-Max-Age: 600');
            } elseif ($nativeOrigin) {
                header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
                header('Access-Control-Allow-Headers: Authorization, Content-Type, X-Lux, X-Lux-Client');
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
        // Con Bearer la sesión no viaja en una cookie: otra página no puede usarla sin conocer el token (no es CSRF-able),
        // y la cookie se ignora. La app nativa (sin sesión todavía: entrar o registrarse) tampoco usa cookies.
        if (Sessions::hasBearer() || self::isNativeClient()) {
            return;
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
        // Solo JSON: un formulario o text/plain de otro sitio no llega a interpretarse (defensa en profundidad contra CSRF).
        $ct = strtolower(trim(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? ''))[0]));
        if ($ct !== 'application/json') {
            throw new ApiError(415, 'unsupported_media_type', 'El cuerpo debe enviarse como application/json.');
        }
        // Las tablas hash de PHP no son aleatorias: miles de claves que colisionan en un mismo objeto
        // hacen que json_decode tarde segundos (DoS). Se limita el número de claves por objeto antes de decodificar.
        if (self::maxKeysPerObject($raw) > (int) Config::get('limits.json_object_keys', 5000)) {
            throw new ApiError(400, 'invalid_json', 'El cuerpo tiene un objeto con demasiadas claves.');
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

    /**
     * Mayor número de claves de un mismo objeto JSON, en tiempo lineal y sin decodificar.
     * No valida el JSON (eso lo hace json_decode después); solo cuenta cadenas seguidas de «:».
     */
    public static function maxKeysPerObject(string $raw): int
    {
        $stack = [];
        $max = 0;
        $len = strlen($raw);
        $i = 0;
        while ($i < $len) {
            $i += strcspn($raw, '"{}', $i);
            if ($i >= $len) {
                break;
            }
            $c = $raw[$i];
            if ($c === '{') {
                if (count($stack) >= 64) {
                    return PHP_INT_MAX; // más profundo de lo que admite json_decode: se rechaza sin decodificar
                }
                $stack[] = 0;
                $i++;
            } elseif ($c === '}') {
                array_pop($stack);
                $i++;
            } else {
                // Cadena: hasta la comilla de cierre no precedida por un número impar de barras.
                $j = $i + 1;
                for (;;) {
                    $q = strpos($raw, '"', $j);
                    if ($q === false) {
                        return $max; // cadena sin cerrar: JSON inválido, lo rechazará json_decode
                    }
                    $k = $q - 1;
                    while ($k > $i && $raw[$k] === '\\') {
                        $k--;
                    }
                    if ((($q - 1 - $k) % 2) === 0) {
                        break;
                    }
                    $j = $q + 1;
                }
                $i = $q + 1;
                $i += strspn($raw, " \t\r\n", $i);
                if ($i < $len && $raw[$i] === ':' && $stack !== []) {
                    $top = array_key_last($stack);
                    if (++$stack[$top] > $max) {
                        $max = $stack[$top];
                    }
                }
            }
        }
        return $max;
    }

    /** Envía un cuerpo JSON ya serializado (p. ej. la bajada de sincronización, sin re-decodificar los datos). */
    public static function sendJsonRaw(int $status, string $json): void
    {
        http_response_code($status);
        echo $json;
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
