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
        ];
    }

    private static function normEmailKey(string $e): string
    {
        return strtolower(trim($e));
    }

    // ---------- Endpoints ----------

    public static function register(): void
    {
        $b = Http::body();
        RateLimit::enforce('register_ip', Http::ip());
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
        Sessions::create((int) $user['id'], true);
        Http::send(201, ['user' => self::userJson($user)]);
    }

    public static function login(): void
    {
        $b = Http::body();
        $ip = Http::ip();
        RateLimit::enforce('login_ip', $ip);
        $emailRaw = is_string($b['email'] ?? null) ? self::normEmailKey($b['email']) : '';
        $pw = is_string($b['password'] ?? null) ? $b['password'] : '';
        if ($emailRaw === '' || $pw === '' || strlen($pw) > 1024 || strlen($emailRaw) > 190) {
            throw new ApiError(401, 'invalid_credentials', 'Correo o contraseña incorrectos.');
        }
        $retry = RateLimit::limited('login_email', $emailRaw);
        if ($retry !== null) {
            RateLimit::fail($retry);
        }
        $user = Db::one('SELECT * FROM users WHERE email = ?', [$emailRaw]);
        $hash = $user ? (string) $user['password_hash'] : (self::algo() === 'argon2id' ? self::DUMMY_ARGON : self::DUMMY_BCRYPT);
        $ok = self::verify($pw, $hash);
        if (!$user || !$ok) {
            RateLimit::record('login_email', $emailRaw);
            throw new ApiError(401, 'invalid_credentials', 'Correo o contraseña incorrectos.');
        }
        RateLimit::clear('login_email', $emailRaw);
        if (self::needsRehash($hash)) {
            Db::q('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [self::hash($pw), time(), $user['id']]);
        }
        // Se regenera la sesión: la anterior (si venía una cookie) se descarta.
        Sessions::destroyCurrent(false);
        Sessions::create((int) $user['id'], Validation::bool($b['remember'] ?? false));
        Http::send(200, ['user' => self::userJson($user)]);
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
        RateLimit::enforce('verify_ip', Http::ip());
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
            foreach (['resend_cooldown', 'resend_user'] as $name) {
                $r = RateLimit::limited($name, $key);
                if ($r !== null) {
                    RateLimit::fail($r);
                }
            }
            RateLimit::record('resend_cooldown', $key);
            RateLimit::record('resend_user', $key);
            self::sendVerification($u);
        }
        Http::send(204);
    }

    public static function forgot(): void
    {
        $b = Http::body();
        $email = Validation::email($b['email'] ?? null);
        RateLimit::enforce('forgot_ip', Http::ip());
        RateLimit::enforce('forgot_email', $email);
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
        RateLimit::enforce('reset_ip', Http::ip());
        $token = Validation::token($b['token'] ?? null);
        $password = Validation::password($b['password'] ?? null);
        $uid = Tokens::consume($token, Tokens::RESET);
        if ($uid === null) {
            throw new ApiError(400, 'invalid_token', 'El enlace no es válido o ha caducado.');
        }
        $now = time();
        Db::q(
            'UPDATE users SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?',
            [self::hash($password), $now, $now, $uid]
        );
        Sessions::destroyAll($uid);
        Http::send(204);
    }

    public static function changePassword(): void
    {
        $c = Sessions::require();
        $u = $c['user'];
        $b = Http::body();
        self::checkPassword($u, $b['current'] ?? null);
        $new = Validation::password($b['password'] ?? null, (string) $u['email']);
        Db::q('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [self::hash($new), time(), $u['id']]);
        Sessions::destroyAll((int) $u['id'], (int) $c['session']['id']);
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
    private static function checkPassword(array $user, mixed $given): void
    {
        $key = (string) $user['id'];
        $retry = RateLimit::limited('password_user', $key);
        if ($retry !== null) {
            RateLimit::fail($retry);
        }
        if (!is_string($given) || $given === '' || strlen($given) > 1024 || !self::verify($given, (string) $user['password_hash'])) {
            RateLimit::record('password_user', $key);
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
