<?php
declare(strict_types=1);

namespace Lux;

/**
 * Roles de cuenta (`user` | `educator` | `admin`) y registro de auditoría.
 *
 * La migración 004 se aplica a mano, y el despliegue web es automático: el código tiene que funcionar también
 * ANTES de migrar. Sin la columna `users.role` todos son `user` (`/auth/me` sigue igual) y las rutas de
 * administración y de educadores responden 503 `migration_pending`.
 */
final class Roles
{
    public const USER = 'user';
    public const EDUCATOR = 'educator';
    public const ADMIN = 'admin';
    public const ALL = [self::USER, self::EDUCATOR, self::ADMIN];

    private static ?bool $ready = null;

    /** ¿Está aplicada la migración 004 (columna `role` y tablas nuevas)? Se consulta una vez por petición. */
    public static function ready(): bool
    {
        if (self::$ready !== null) {
            return self::$ready;
        }
        try {
            Db::one('SELECT role, role_granted_at, role_granted_by FROM users LIMIT 1');
            Db::one('SELECT id FROM educator_requests LIMIT 1');
            Db::one('SELECT id FROM audit_log LIMIT 1');
            return self::$ready = true;
        } catch (\Throwable $e) {
            return self::$ready = false;
        }
    }

    /** Rol de una fila de `users` (siempre `user` si falta la columna o trae un valor desconocido). */
    public static function of(array $user): string
    {
        $r = $user['role'] ?? self::USER;
        return is_string($r) && in_array($r, self::ALL, true) ? $r : self::USER;
    }

    public static function requireReady(): void
    {
        if (!self::ready()) {
            throw new ApiError(503, 'migration_pending', 'Esta función aún no está disponible: falta aplicar la migración 004 en el servidor.');
        }
    }

    /** Sesión con el rol exigido (o 401/403/503). Devuelve el contexto de la sesión. */
    public static function requireRole(string ...$allowed): array
    {
        $c = Sessions::require();
        self::requireReady();
        if (!in_array(self::of($c['user']), $allowed, true)) {
            throw new ApiError(403, 'forbidden', 'No tienes permiso para esto.');
        }
        return $c;
    }

    /**
     * Anota una acción en `audit_log`. Dentro de la misma transacción que la acción, para que no haya acciones sin
     * registro. `$detail` nunca debe llevar contraseñas ni datos sincronizados.
     *
     * @param array<string,mixed>|null $detail
     */
    public static function audit(?int $actorId, string $action, ?int $targetUserId, ?array $detail = null, bool $withIp = true): void
    {
        Db::q(
            'INSERT INTO audit_log (actor_id, action, target_user_id, detail, ip, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            [
                $actorId, $action, $targetUserId,
                $detail === null ? null : json_encode($detail, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                $withIp ? Http::ip() : null,
                time(),
            ]
        );
    }

    /** Correos de los administradores (más `admin_notify_email` si se configura) para los avisos. @return list<string> */
    public static function adminEmails(): array
    {
        $out = [];
        foreach (Db::all('SELECT email FROM users WHERE role = ? AND email_verified_at IS NOT NULL', [self::ADMIN]) as $r) {
            $out[] = (string) $r['email'];
        }
        $extra = Config::get('admin_notify_email');
        if (is_string($extra) && Validation::emailOrNull($extra) !== null) {
            $out[] = strtolower(trim($extra));
        }
        return array_values(array_unique($out));
    }
}
