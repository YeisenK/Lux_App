<?php
declare(strict_types=1);

namespace Lux;

/**
 * Sesiones: token aleatorio en cookie HttpOnly (web) o en `Authorization: Bearer` (app nativa); en la base de datos
 * solo se guarda su SHA-256. Es la misma tabla, con las mismas caducidades, para los dos transportes.
 * Si una petición trae a la vez cookie y Bearer, manda el Bearer (y la cookie se ignora por completo).
 */
final class Sessions
{
    public const COOKIE = 'lux_session';

    /** @var array{session:array,user:array}|null|false */
    private static array|null|false $current = false;

    /**
     * Crea una sesión y devuelve el token en claro. Con $cookie=false (clientes nativos) no se pone cookie:
     * el token se devuelve en la respuesta y el cliente lo manda como Bearer.
     */
    public static function create(int $userId, bool $remember, bool $cookie = true): string
    {
        $now = time();
        $ttl = (int) Config::get($remember ? 'session.ttl_remember' : 'session.ttl_session');
        $abs = $now + (int) Config::get('session.absolute_max');
        $exp = min($now + $ttl, $abs);
        $raw = bin2hex(random_bytes(32));
        Db::q(
            'INSERT INTO sessions (user_id, token_hash, created_at, last_seen_at, expires_at, absolute_expires_at, remember, ip, user_agent, label)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [$userId, hash('sha256', $raw), $now, $now, $exp, $abs, $remember ? 1 : 0, Http::ip(), Http::userAgent(), $cookie ? self::label(Http::userAgent()) : 'App Lux en Android']
        );
        // Limpieza ocasional: sesiones y tokens caducados no deben quedarse en la base de datos para siempre.
        if (random_int(1, 50) === 1) {
            Db::q('DELETE FROM sessions WHERE expires_at <= ? OR absolute_expires_at <= ?', [$now, $now]);
            Db::q('DELETE FROM tokens WHERE expires_at < ?', [$now - 86400]);
        }
        self::$current = false;
        if ($cookie) {
            self::setCookie($raw, $remember ? $exp : null);
        }
        return $raw;
    }

    /** Valor crudo de la cabecera Authorization (Apache/LiteSpeed la pasan a veces como REDIRECT_HTTP_AUTHORIZATION). */
    private static function authorizationHeader(): ?string
    {
        foreach (['HTTP_AUTHORIZATION', 'REDIRECT_HTTP_AUTHORIZATION'] as $k) {
            if (isset($_SERVER[$k]) && is_string($_SERVER[$k]) && trim($_SERVER[$k]) !== '') {
                return trim($_SERVER[$k]);
            }
        }
        return null;
    }

    /** ¿La petición se autentica con `Authorization: Bearer …` (sea cual sea el valor)? */
    public static function hasBearer(): bool
    {
        $h = self::authorizationHeader();
        return $h !== null && preg_match('/^Bearer(\s|$)/i', $h) === 1;
    }

    /**
     * Token de la petición. Con Bearer se usa SOLO el Bearer (aunque venga también una cookie); un Bearer mal formado
     * cuenta como token inválido (401), nunca se recurre a la cookie.
     */
    private static function presentedToken(): ?string
    {
        if (self::hasBearer()) {
            $t = trim(substr((string) self::authorizationHeader(), 6));
            return preg_match('/^[a-f0-9]{64}$/D', $t) ? $t : null;
        }
        $t = $_COOKIE[self::COOKIE] ?? null;
        return is_string($t) && preg_match('/^[a-f0-9]{64}$/D', $t) ? $t : null;
    }

    /** Sesión actual (con renovación al usarla) o null. */
    public static function current(): ?array
    {
        if (self::$current !== false) {
            return self::$current;
        }
        $raw = self::presentedToken();
        if ($raw === null) {
            return self::$current = null;
        }
        $s = Db::one('SELECT * FROM sessions WHERE token_hash = ?', [hash('sha256', $raw)]);
        if (!$s) {
            return self::$current = null;
        }
        $now = time();
        if ((int) $s['expires_at'] <= $now || (int) $s['absolute_expires_at'] <= $now) {
            Db::q('DELETE FROM sessions WHERE id = ?', [$s['id']]);
            return self::$current = null;
        }
        $user = Db::one('SELECT * FROM users WHERE id = ?', [$s['user_id']]);
        if (!$user) {
            return self::$current = null;
        }
        if ($now - (int) $s['last_seen_at'] >= (int) Config::get('session.touch_interval')) {
            $ttl = (int) Config::get($s['remember'] ? 'session.ttl_remember' : 'session.ttl_session');
            $exp = min($now + $ttl, (int) $s['absolute_expires_at']);
            Db::q('UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE id = ?', [$now, $exp, $s['id']]);
            $s['last_seen_at'] = $now;
            $s['expires_at'] = $exp;
            if ($s['remember'] && !self::hasBearer()) {
                self::setCookie($raw, $exp);
            }
        }
        return self::$current = ['session' => $s, 'user' => $user];
    }

    /** Exige sesión o responde 401. */
    public static function require(): array
    {
        $c = self::current();
        if ($c === null) {
            throw new ApiError(401, 'unauthenticated', 'Necesitas iniciar sesión.');
        }
        return $c;
    }

    public static function destroyCurrent(bool $clearCookie = true): void
    {
        $raw = self::presentedToken();
        if ($raw !== null) {
            Db::q('DELETE FROM sessions WHERE token_hash = ?', [hash('sha256', $raw)]);
        }
        self::$current = null;
        if ($clearCookie && !self::hasBearer()) {
            self::clearCookie();
        }
    }

    /** Cierra todas las sesiones del usuario (menos $exceptId si se indica). */
    public static function destroyAll(int $userId, ?int $exceptId = null): void
    {
        if ($exceptId === null) {
            Db::q('DELETE FROM sessions WHERE user_id = ?', [$userId]);
        } else {
            Db::q('DELETE FROM sessions WHERE user_id = ? AND id <> ?', [$userId, $exceptId]);
        }
    }

    /** @return list<array<string,mixed>> */
    public static function listFor(int $userId, int $currentId): array
    {
        $rows = Db::all(
            'SELECT id, label, created_at, last_seen_at FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY last_seen_at DESC',
            [$userId, time()]
        );
        return array_map(static fn (array $r) => [
            'id' => (string) $r['id'],
            'label' => (string) $r['label'],
            'createdAt' => gmdate('c', (int) $r['created_at']),
            'lastSeenAt' => gmdate('c', (int) $r['last_seen_at']),
            'current' => (int) $r['id'] === $currentId,
        ], $rows);
    }

    private static function setCookie(string $raw, ?int $expires): void
    {
        $opts = [
            'path' => (string) (Config::get('cookie_path') ?? '/'), 'httponly' => true, 'samesite' => 'Lax', 'secure' => Http::cookieSecure(),
        ];
        if ($expires !== null) {
            $opts['expires'] = $expires;
        }
        setcookie(self::COOKIE, $raw, $opts);
    }

    private static function clearCookie(): void
    {
        setcookie(self::COOKIE, '', [
            'path' => (string) (Config::get('cookie_path') ?? '/'), 'httponly' => true, 'samesite' => 'Lax', 'secure' => Http::cookieSecure(), 'expires' => 1,
        ]);
    }

    /** Etiqueta legible a partir del User-Agent, p. ej. «Firefox en Linux». */
    public static function label(string $ua): string
    {
        $browser = 'Navegador';
        foreach ([['Edg/', 'Edge'], ['OPR/', 'Opera'], ['Firefox/', 'Firefox'], ['Chrome/', 'Chrome'], ['Safari/', 'Safari'], ['curl/', 'curl'], ['node', 'Node']] as [$needle, $name]) {
            if (stripos($ua, $needle) !== false) {
                $browser = $name;
                break;
            }
        }
        $os = null;
        foreach ([['Android', 'Android'], ['iPhone', 'iOS'], ['iPad', 'iOS'], ['Windows', 'Windows'], ['Mac OS', 'macOS'], ['Linux', 'Linux']] as [$needle, $name]) {
            if (stripos($ua, $needle) !== false) {
                $os = $name;
                break;
            }
        }
        return $os ? "$browser en $os" : $browser;
    }
}
