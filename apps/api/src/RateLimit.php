<?php
declare(strict_types=1);

namespace Lux;

/**
 * Limitador de intentos por ventana deslizante, guardado en la tabla `rate_limits`.
 *
 * Sin carreras: cada intento se anota ANTES de decidir (`hit`) y solo cuentan los intentos
 * anteriores o iguales al propio (por id autoincremental). Así, N peticiones simultáneas no pueden
 * pasar todas la comprobación antes de que ninguna se anote. Los intentos rechazados se borran para
 * que insistir no alargue el bloqueo ni llene la tabla.
 */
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

    /** Segundos hasta poder reintentar, o null si no está limitado (solo consulta, no anota). */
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
        self::insert(self::bucket($name, $key));
    }

    private static function insert(string $bucket): int
    {
        Db::q('INSERT INTO rate_limits (bucket, ts) VALUES (?, ?)', [$bucket, time()]);
        $id = (int) Db::pdo()->lastInsertId();
        if (random_int(1, 100) === 1) {
            Db::q('DELETE FROM rate_limits WHERE ts < ?', [time() - 86400]);
        }
        return $id;
    }

    /**
     * Anota el intento y lo rechaza (429) si con él se supera el límite. Atómico frente a peticiones simultáneas.
     */
    public static function hit(string $name, string $key): void
    {
        [$max, $win] = self::spec($name);
        $bucket = self::bucket($name, $key);
        $id = self::insert($bucket);
        $now = time();
        $row = Db::one(
            'SELECT COUNT(*) AS n, MIN(ts) AS oldest FROM rate_limits WHERE bucket = ? AND ts > ? AND id <= ?',
            [$bucket, $now - $win, $id]
        );
        if ($row && (int) $row['n'] > $max) {
            Db::q('DELETE FROM rate_limits WHERE id = ?', [$id]);
            self::fail(max(1, (int) $row['oldest'] + $win - $now));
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

    /** Comprueba el límite y anota el intento (equivale a `hit`). */
    public static function enforce(string $name, string $key): void
    {
        self::hit($name, $key);
    }
}
