<?php
declare(strict_types=1);

namespace Lux;

/** Limitador de intentos por ventana deslizante, guardado en la tabla `rate_limits`. */
final class RateLimit
{
    /** @return array{0:int,1:int} [intentos, ventana] */
    private static function spec(string $name): array
    {
        $s = Config::get("rate_limits.$name", [10, 900]);
        return [(int) $s[0], (int) $s[1]];
    }

    private static function bucket(string $name, string $key): string
    {
        return $name . ':' . hash('sha256', $key);
    }

    /** Segundos hasta poder reintentar, o null si no está limitado. */
    public static function limited(string $name, string $key): ?int
    {
        [$max, $win] = self::spec($name);
        $now = time();
        $row = Db::one(
            'SELECT COUNT(*) AS n, MIN(ts) AS oldest FROM rate_limits WHERE bucket = ? AND ts > ?',
            [self::bucket($name, $key), $now - $win]
        );
        if ($row && (int) $row['n'] >= $max) {
            return max(1, (int) $row['oldest'] + $win - $now);
        }
        return null;
    }

    public static function record(string $name, string $key): void
    {
        Db::q('INSERT INTO rate_limits (bucket, ts) VALUES (?, ?)', [self::bucket($name, $key), time()]);
        if (random_int(1, 100) === 1) {
            Db::q('DELETE FROM rate_limits WHERE ts < ?', [time() - 86400]);
        }
    }

    public static function clear(string $name, string $key): void
    {
        Db::q('DELETE FROM rate_limits WHERE bucket = ?', [self::bucket($name, $key)]);
    }

    public static function fail(int $retry): never
    {
        throw new ApiError(
            429, 'rate_limited', 'Demasiados intentos. Inténtalo de nuevo en unos minutos.',
            ['retryAfter' => $retry], ['Retry-After' => (string) $retry]
        );
    }

    /** Comprueba el límite y, si no se ha superado, registra el intento. */
    public static function enforce(string $name, string $key): void
    {
        $r = self::limited($name, $key);
        if ($r !== null) {
            self::fail($r);
        }
        self::record($name, $key);
    }
}
