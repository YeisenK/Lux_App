<?php
declare(strict_types=1);

namespace Lux;

/** Cuentas: registro, acceso, verificación, recuperación y gestión de la cuenta. */
final class Auth
{
    // Hashes ficticios (de «dummy-lux») para gastar el mismo tiempo cuando el correo no existe.
    private const DUMMY_ARGON = '$argon2id$v=19$m=65536,t=4,p=1$KISUw3J9t+ZTYpDWDrG9xw$raxGx/6XtbMvRvWEqHu7yqY8VbiPo6agTNZA9YhahvI';
    private const DUMMY_BCRYPT = '$2y$12$1oSlVjdEiArM/zI2VUBwLOrZqLFDbg13WEqmRXnivOX6uiYRuKl7i';

    // ---------- Contraseñas ----------

    public static function algo(): string
    {
        $a = (string) Config::get('password.algo', 'auto');
        if ($a === 'bcrypt') {
            return 'bcrypt';
        }
        if (defined('PASSWORD_ARGON2ID') && ($a === 'argon2id' || $a === 'auto')) {
            return 'argon2id';
        }
        return 'bcrypt';
    }

    /** bcrypt trunca a 72 bytes: se prehashea para que cuenten todos los caracteres. */
    private static function prep(string $pw, string $hash): string
    {
        return str_starts_with($hash, '$2y$') ? base64_encode(hash('sha256', $pw, true)) : $pw;
    }

    /** @return array<string,int> */
    private static function argonOptions(): array
    {
        return [
            'memory_cost' => (int) Config::get('password.argon2_memory'),
            'time_cost' => (int) Config::get('password.argon2_time'),
            'threads' => (int) Config::get('password.argon2_threads'),
        ];
    }

    public static function hash(string $pw): string
    {
        if (self::algo() === 'argon2id') {
            return password_hash($pw, PASSWORD_ARGON2ID, self::argonOptions());
        }
        return password_hash(base64_encode(hash('sha256', $pw, true)), PASSWORD_BCRYPT, ['cost' => (int) Config::get('password.bcrypt_cost')]);
    }

    public static function verify(string $pw, string $hash): bool
    {
        return password_verify(self::prep($pw, $hash), $hash);
    }

    public static function needsRehash(string $hash): bool
    {
        if (self::algo() === 'argon2id') {
            return password_needs_rehash($hash, PASSWORD_ARGON2ID, self::argonOptions());
        }
        return password_needs_rehash($hash, PASSWORD_BCRYPT, ['cost' => (int) Config::get('password.bcrypt_cost')]);
    }

    // ---------- Representación ----------

    public static function userJson(array $u): array
    {
        return [
            'id' => (int) $u['id'],
            'email' => (string) $u['email'],
            'name' => $u['name'] !== null && $u['name'] !== '' ? (string) $u['name'] : null,
            'verified' => $u['email_verified_at'] !== null,
            'createdAt' => gmdate('c', (int) $u['created_at']),
            // Sin la migración 004 no hay columna: todos son «user» (ver Roles).
            'role' => Roles::of($u),
        ] + ((int) ($u['must_change_password'] ?? 0) === 1 ? ['mustChangePassword' => true] : []);
    }

    /**
     * Respuesta de entrar o registrarse. A la app nativa (`X-Lux-Client: android`) se le devuelve además el token de
     * sesión, que mandará como Bearer (sin cookie). A los clientes web, nunca: su sesión vive solo en la cookie HttpOnly.
     */
    private static function sessionResponse(int $status, array $user, bool $remember): void
    {
        $native = Http::isNativeClient();
        $token = Sessions::create((int) $user['id'], $remember, !$native);
        Http::send($status, ['user' => self::userJson($user)] + ($native ? ['token' => $token] : []));
    }

    // ---------- Endpoints ----------

    public static function register(): void
    {
        $b = Http::body();
        RateLimit::hit('register_ip', Http::ipKey());
        $email = Validation::email($b['email'] ?? null);
        $password = Validation::password($b['password'] ?? null, $email);
        $name = Validation::name($b['name'] ?? null);

        if (Db::one('SELECT id FROM users WHERE email = ?', [$email])) {
            throw new ApiError(409, 'email_in_use', 'Ya existe una cuenta con ese correo.');
        }
        $hash = self::hash($password);
        $now = time();
        try {
            Db::q(
                'INSERT INTO users (email, password_hash, name, rev, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)',
                [$email, $hash, $name, $now, $now]
            );
        } catch (\PDOException $e) {
            if (Db::one('SELECT id FROM users WHERE email = ?', [$email])) {
                throw new ApiError(409, 'email_in_use', 'Ya existe una cuenta con ese correo.');
            }
            throw $e;
        }
        $user = Db::one('SELECT * FROM users WHERE email = ?', [$email]);
        self::sendVerification($user);
        self::sessionResponse(201, $user, true);
    }

    public static function login(): void
    {
        $b = Http::body();
        RateLimit::hit('login_ip', Http::ipKey());
        // Mismo formato que en el registro (ASCII, sin comillas ni IP literales). Así la clave del límite por
        // correo es canónica: con la intercalación de MySQL, variantes Unicode («ｕ», «ß»…) podrían coincidir
        // con la misma fila y saltarse el límite por correo.
        $email = Validation::emailOrNull($b['email'] ?? null);
        $pw = is_string($b['password'] ?? null) ? $b['password'] : '';
        if ($email === null || $pw === '' || strlen($pw) > 1024) {
            throw new ApiError(401, 'invalid_credentials', 'Correo o contraseña incorrectos.');
        }
        // Se anota el intento antes de comprobar la contraseña (sin carreras); un acierto lo borra.
        RateLimit::hit('login_email', $email);
        $user = Db::one('SELECT * FROM users WHERE email = ?', [$email]);
        $hash = $user ? (string) $user['password_hash'] : (self::algo() === 'argon2id' ? self::DUMMY_ARGON : self::DUMMY_BCRYPT);
        $ok = self::verify($pw, $hash);
        if (!$user || !$ok || !hash_equals(strtolower((string) $user['email']), $email)) {
            throw new ApiError(401, 'invalid_credentials', 'Correo o contraseña incorrectos.');
        }
        RateLimit::clear('login_email', $email);
        if (self::needsRehash($hash)) {
            Db::q('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [self::hash($pw), time(), $user['id']]);
        }
        // Se regenera la sesión: la anterior (si venía una cookie) se descarta.
        Sessions::destroyCurrent(false);
        // La app nativa guarda la sesión como «recordarme» (no hay «cerrar el navegador» que la termine).
        self::sessionResponse(200, $user, Http::isNativeClient() || Validation::bool($b['remember'] ?? false));
    }

    public static function logout(): void
    {
        Sessions::destroyCurrent();
        Http::send(204);
    }

    public static function logoutAll(): void
    {
        $c = Sessions::require();
        Sessions::destroyAll((int) $c['user']['id']);
        Sessions::destroyCurrent();
        Http::send(204);
    }

    public static function me(): void
    {
        $c = Sessions::require();
        Http::send(200, ['user' => self::userJson($c['user'])]);
    }

    public static function verifyEmail(): void
    {
        $b = Http::body();
        RateLimit::hit('verify_ip', Http::ipKey());
        $token = Validation::token($b['token'] ?? null);
        $uid = Tokens::consume($token, Tokens::VERIFY);
        if ($uid === null) {
            throw new ApiError(400, 'invalid_token', 'El enlace no es válido o ha caducado.');
        }
        Db::q('UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?', [time(), time(), $uid]);
        Http::send(200, ['user' => self::userJson(Db::one('SELECT * FROM users WHERE id = ?', [$uid]))]);
    }

    public static function resendVerification(): void
    {
        $c = Sessions::require();
        $u = $c['user'];
        if ($u['email_verified_at'] === null) {
            $key = (string) $u['id'];
            RateLimit::hit('resend_cooldown', $key);
            RateLimit::hit('resend_user', $key);
            self::sendVerification($u);
        }
        Http::send(204);
    }

    public static function forgot(): void
    {
        $b = Http::body();
        $email = Validation::email($b['email'] ?? null);
        RateLimit::hit('forgot_ip', Http::ipKey());
        RateLimit::hit('forgot_email', $email);
        $user = Db::one('SELECT * FROM users WHERE email = ?', [$email]);
        if ($user) {
            $token = Tokens::create((int) $user['id'], Tokens::RESET);
            $link = self::link('restablecer', $token);
            $name = $user['name'];
            $to = (string) $user['email'];
            Http::defer(static function () use ($to, $name, $link): void {
                [$subject, $text, $html] = MailTemplates::reset($name, $link);
                Mailer::send($to, $subject, $text, $html);
            });
        }
        Http::send(204);
    }

    public static function reset(): void
    {
        $b = Http::body();
        RateLimit::hit('reset_ip', Http::ipKey());
        $token = Validation::token($b['token'] ?? null);
        $password = Validation::password($b['password'] ?? null);
        $uid = Tokens::consume($token, Tokens::RESET);
        if ($uid === null) {
            throw new ApiError(400, 'invalid_token', 'El enlace no es válido o ha caducado.');
        }
        $hash = self::hash($password);
        Db::transaction(static function () use ($uid, $hash): void {
            $u = Db::lockUser($uid);
            if (!$u) {
                return;
            }
            // Pre-secuestro: si la cuenta nunca se verificó, quien la creó no demostró ser dueño del correo.
            // Quien la recupera ahora sí: se descartan los datos que subió el creador (p. ej. repositorios de
            // contenido maliciosos) y sus tokens pendientes. Las copias locales de sus dispositivos no se tocan.
            if ($u['email_verified_at'] === null) {
                Db::q('DELETE FROM records WHERE user_id = ?', [$uid]);
            }
            Db::q('DELETE FROM tokens WHERE user_id = ? AND used_at IS NULL', [$uid]);
            $now = time();
            Db::q(
                'UPDATE users SET password_hash = ?, must_change_password = 0, email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?',
                [$hash, $now, $now, $uid]
            );
            Sessions::destroyAll($uid);
        });
        Http::send(204);
    }

    public static function changePassword(): void
    {
        $c = Sessions::require();
        $u = $c['user'];
        $b = Http::body();
        self::checkPassword($u, $b['current'] ?? null);
        $new = Validation::password($b['password'] ?? null, (string) $u['email']);
        if (hash_equals((string) $b['current'], $new)) {
            throw new ApiError(422, 'validation_error', 'La nueva contraseña debe ser distinta de la actual.', ['field' => 'password']);
        }
        Db::q('UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?', [self::hash($new), time(), $u['id']]);
        Sessions::destroyAll((int) $u['id'], (int) $c['session']['id']);
        // Un enlace de restablecimiento pedido antes del cambio ya no debe servir.
        Db::q('DELETE FROM tokens WHERE user_id = ? AND type = ? AND used_at IS NULL', [$u['id'], Tokens::RESET]);
        Http::send(204);
    }

    public static function sessions(): void
    {
        $c = Sessions::require();
        Http::send(200, ['sessions' => Sessions::listFor((int) $c['user']['id'], (int) $c['session']['id'])]);
    }

    public static function deleteAccount(): void
    {
        $c = Sessions::require();
        $u = $c['user'];
        $b = Http::body();
        self::checkPassword($u, $b['password'] ?? null);
        $id = (int) $u['id'];
        Db::transaction(static function () use ($id): void {
            Db::lockUser($id);
            foreach (['records', 'tokens', 'sessions'] as $t) {
                Db::q("DELETE FROM $t WHERE user_id = ?", [$id]);
            }
            Db::q('DELETE FROM users WHERE id = ?', [$id]);
        });
        Sessions::destroyCurrent();
        Http::send(204);
    }

    // ---------- Auxiliares ----------

    /** Comprueba la contraseña actual del usuario con límite de intentos. */
    public static function checkPassword(array $user, mixed $given): void
    {
        $key = (string) $user['id'];
        RateLimit::hit('password_user', $key); // se anota antes de comprobar (sin carreras); un acierto lo borra
        if (!is_string($given) || $given === '' || strlen($given) > 1024 || !self::verify($given, (string) $user['password_hash'])) {
            throw new ApiError(403, 'invalid_password', 'La contraseña no es correcta.');
        }
        RateLimit::clear('password_user', $key);
    }

    private static function link(string $page, string $token): string
    {
        return rtrim((string) Config::get('app_url'), '/') . '/' . $page . '/?token=' . $token;
    }

    private static function sendVerification(array $user): void
    {
        $token = Tokens::create((int) $user['id'], Tokens::VERIFY);
        $link = self::link('verificar', $token);
        $to = (string) $user['email'];
        $name = $user['name'];
        Http::defer(static function () use ($to, $name, $link): void {
            [$subject, $text, $html] = MailTemplates::verify($name, $link);
            Mailer::send($to, $subject, $text, $html);
        });
    }
}
