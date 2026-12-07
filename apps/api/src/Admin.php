<?php
declare(strict_types=1);

namespace Lux;

/**
 * Operaciones de administración (las usan admin.php por CLI e install.php con el setup_token).
 * Nunca están en las rutas de la API.
 */
final class Admin
{
    /**
     * Pone una contraseña temporal: la persona tendrá que cambiarla al entrar (must_change_password = 1).
     * Cierra todas sus sesiones y anula los enlaces de restablecimiento pendientes. Con $verify marca el correo como verificado.
     *
     * @return array{id:int,email:string,verified:bool,mustChangePassword:bool}
     */
    public static function setTemporaryPassword(string $email, string $password, bool $verify): array
    {
        $email = Validation::email($email);
        $password = Validation::password($password, $email);
        $hash = Auth::hash($password);
        $id = self::userId($email);
        Db::transaction(static function () use ($id, $hash, $verify): void {
            Db::lockUser($id);
            $now = time();
            Db::q(
                'UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = ?'
                . ($verify ? ', email_verified_at = COALESCE(email_verified_at, ?)' : '') . ' WHERE id = ?',
                $verify ? [$hash, $now, $now, $id] : [$hash, $now, $id]
            );
            Sessions::destroyAll($id);
            Db::q('DELETE FROM tokens WHERE user_id = ? AND type = ? AND used_at IS NULL', [$id, Tokens::RESET]);
        });
        return self::summary($id);
    }

    /** Marca el correo como verificado (sin tocar la contraseña ni las sesiones). */
    public static function verify(string $email): array
    {
        $id = self::userId(Validation::email($email));
        $now = time();
        Db::q('UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?', [$now, $now, $id]);
        return self::summary($id);
    }

    private static function userId(string $email): int
    {
        $u = Db::one('SELECT id FROM users WHERE email = ?', [$email]);
        if (!$u) {
            throw new ApiError(404, 'user_not_found', 'No existe ninguna cuenta con ese correo.');
        }
        return (int) $u['id'];
    }

    /** @return array{id:int,email:string,verified:bool,mustChangePassword:bool} */
    private static function summary(int $id): array
    {
        $u = Db::one('SELECT id, email, email_verified_at, must_change_password FROM users WHERE id = ?', [$id]) ?? [];
        return [
            'id' => (int) $u['id'],
            'email' => (string) $u['email'],
            'verified' => $u['email_verified_at'] !== null,
            'mustChangePassword' => (int) $u['must_change_password'] === 1,
        ];
    }
}
