<?php
declare(strict_types=1);

namespace Lux;

/** Tokens de un solo uso (verificación de correo y restablecimiento de contraseña). */
final class Tokens
{
    public const VERIFY = 'verify';
    public const RESET = 'reset';

    /** Crea un token nuevo e invalida los anteriores sin usar del mismo tipo. Devuelve el valor en claro. */
    public static function create(int $userId, string $type): string
    {
        $ttl = (int) Config::get($type === self::RESET ? 'tokens.reset_ttl' : 'tokens.verify_ttl');
        $raw = bin2hex(random_bytes(32));
        Db::q('DELETE FROM tokens WHERE user_id = ? AND type = ? AND used_at IS NULL', [$userId, $type]);
        Db::q(
            'INSERT INTO tokens (user_id, type, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?)',
            [$userId, $type, hash('sha256', $raw), time(), time() + $ttl]
        );
        return $raw;
    }

    /** Consume el token (atómico, un solo uso). Devuelve el id del usuario o null si no es válido. */
    public static function consume(string $raw, string $type): ?int
    {
        $hash = hash('sha256', $raw);
        $row = Db::one('SELECT id, user_id, expires_at, used_at FROM tokens WHERE token_hash = ? AND type = ?', [$hash, $type]);
        if (!$row || $row['used_at'] !== null || (int) $row['expires_at'] < time()) {
            return null;
        }
        $st = Db::q('UPDATE tokens SET used_at = ? WHERE id = ? AND used_at IS NULL', [time(), $row['id']]);
        return $st->rowCount() === 1 ? (int) $row['user_id'] : null;
    }
}
