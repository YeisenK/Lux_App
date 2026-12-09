<?php
declare(strict_types=1);

namespace Lux;

/**
 * Rutas `/admin/*` (panel de cuentas). Solo para el rol `admin`.
 *
 * Privacidad: solo datos de la cuenta (correo, nombre, fechas, sesiones). Nunca se consulta la tabla `records`
 * (lo sincronizado, diario incluido) ni los hashes de contraseña: los SELECT nombran las columnas, no usan `*`.
 * Todas las acciones (POST) exigen la contraseña del administrador y quedan en `audit_log`.
 * Nadie puede dar ni quitar `admin` por la web (solo `php admin.php user:set-role`), ni cambiarse el rol a sí mismo.
 */
final class AdminPanel
{
    private const PAGE_SIZE = 50;
    private const USER_COLS = 'u.id, u.email, u.name, u.role, u.email_verified_at, u.created_at, u.role_granted_at';

    // ---------- Auxiliares ----------

    /** Administrador con sesión + límite de lecturas. */
    private static function reader(): array
    {
        $c = Roles::requireRole(Roles::ADMIN);
        RateLimit::hit('admin_read', (string) $c['user']['id']);
        return $c['user'];
    }

    /** Administrador con sesión + límite de acciones + reautenticación con contraseña. @return array{0:array,1:array} [admin, cuerpo] */
    private static function writer(): array
    {
        $c = Roles::requireRole(Roles::ADMIN);
        $admin = $c['user'];
        RateLimit::hit('admin_write', (string) $admin['id']);
        $b = Http::body();
        if (!is_array($b)) {
            throw new ApiError(400, 'invalid_json', 'El cuerpo debe ser un objeto JSON.');
        }
        Auth::checkPassword($admin, $b['password'] ?? null);
        return [$admin, $b];
    }

    private static function iso(mixed $ts): ?string
    {
        return $ts === null ? null : gmdate('c', (int) $ts);
    }

    private static function intId(mixed $v, string $field = 'id'): int
    {
        if (is_string($v) && preg_match('/^[0-9]{1,18}$/', $v)) {
            return (int) $v;
        }
        if (is_int($v) && $v > 0) {
            return $v;
        }
        Validation::fail($field, 'Identificador no válido.');
    }

    private static function page(): int
    {
        $p = $_GET['page'] ?? '1';
        return is_string($p) && preg_match('/^[0-9]{1,6}$/', $p) ? max(1, (int) $p) : 1;
    }

    /** @return array<string,mixed> */
    private static function userJson(array $r): array
    {
        return [
            'id' => (int) $r['id'],
            'email' => (string) $r['email'],
            'name' => $r['name'] !== null && $r['name'] !== '' ? (string) $r['name'] : null,
            'role' => Roles::of($r),
            'verified' => $r['email_verified_at'] !== null,
            'createdAt' => gmdate('c', (int) $r['created_at']),
            'lastSeenAt' => self::iso($r['last_seen'] ?? null),
            'sessions' => (int) ($r['nsess'] ?? 0),
        ];
    }

    private const WITH_SESSIONS = ', (SELECT MAX(s.last_seen_at) FROM sessions s WHERE s.user_id = u.id) AS last_seen,
        (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?) AS nsess';

    private static function loadUser(int $id): array
    {
        $r = Db::one('SELECT ' . self::USER_COLS . self::WITH_SESSIONS . ' FROM users u WHERE u.id = ?', [time(), $id]);
        if (!$r) {
            throw new ApiError(404, 'user_not_found', 'No existe esa cuenta.');
        }
        return $r;
    }

    /** @return array<string,mixed> */
    private static function requestRow(array $r): array
    {
        return [
            'id' => (int) $r['id'],
            'user' => ['id' => (int) $r['user_id'], 'email' => (string) ($r['email'] ?? ''), 'name' => ($r['name'] ?? '') !== '' ? $r['name'] : null],
            'institution' => (string) $r['institution'],
            'level' => (string) $r['level'],
            'reason' => (string) $r['reason'],
            'status' => (string) $r['status'],
            'note' => $r['note'] !== null ? (string) $r['note'] : null,
            'createdAt' => gmdate('c', (int) $r['created_at']),
            'decidedAt' => self::iso($r['decided_at']),
        ];
    }

    private const REQ_SQL = 'SELECT r.*, u.email, u.name FROM educator_requests r JOIN users u ON u.id = r.user_id';

    // ---------- Lecturas ----------

    public static function stats(): void
    {
        self::reader();
        $now = time();
        $one = static fn (string $sql, array $p = []): int => (int) (Db::one($sql, $p)['n'] ?? 0);
        $weeks = [];
        for ($i = 11; $i >= 0; $i--) {
            $weeks[gmdate('o-\WW', $now - $i * 7 * 86400)] = 0;
        }
        $since = $now - 12 * 7 * 86400 - 7 * 86400;
        foreach (Db::all('SELECT created_at FROM users WHERE created_at >= ?', [$since]) as $r) {
            $w = gmdate('o-\WW', (int) $r['created_at']);
            if (isset($weeks[$w])) {
                $weeks[$w]++;
            }
        }
        $by = [];
        foreach ($weeks as $w => $n) {
            $by[] = ['week' => $w, 'count' => $n];
        }
        Http::send(200, [
            'users' => $one('SELECT COUNT(*) AS n FROM users'),
            'verified' => $one('SELECT COUNT(*) AS n FROM users WHERE email_verified_at IS NOT NULL'),
            'educators' => $one('SELECT COUNT(*) AS n FROM users WHERE role = ?', [Roles::EDUCATOR]),
            'admins' => $one('SELECT COUNT(*) AS n FROM users WHERE role = ?', [Roles::ADMIN]),
            'pendingRequests' => $one("SELECT COUNT(*) AS n FROM educator_requests WHERE status = 'pending'"),
            'active30d' => $one('SELECT COUNT(DISTINCT user_id) AS n FROM sessions WHERE last_seen_at > ?', [$now - 30 * 86400]),
            'signupsByWeek' => $by,
        ]);
    }

    public static function users(): void
    {
        self::reader();
        $where = [];
        $p = [];
        $q = $_GET['q'] ?? '';
        if (is_string($q) && trim($q) !== '') {
            $like = '%' . strtr(mb_substr(trim($q), 0, 100), ['!' => '!!', '%' => '!%', '_' => '!_']) . '%';
            $where[] = "(u.email LIKE ? ESCAPE '!' OR u.name LIKE ? ESCAPE '!')";
            array_push($p, $like, $like);
        }
        $role = $_GET['role'] ?? '';
        if ($role !== '' && $role !== null) {
            if (!is_string($role) || !in_array($role, Roles::ALL, true)) {
                Validation::fail('role', 'Rol no válido.');
            }
            $where[] = 'u.role = ?';
            $p[] = $role;
        }
        $ver = $_GET['verified'] ?? '';
        if ($ver === '1' || $ver === 'true') {
            $where[] = 'u.email_verified_at IS NOT NULL';
        } elseif ($ver === '0' || $ver === 'false') {
            $where[] = 'u.email_verified_at IS NULL';
        } elseif ($ver !== '' && $ver !== null) {
            Validation::fail('verified', 'Valor no válido.');
        }
        $w = $where ? ' WHERE ' . implode(' AND ', $where) : '';
        $page = self::page();
        $total = (int) (Db::one('SELECT COUNT(*) AS n FROM users u' . $w, $p)['n'] ?? 0);
        $off = ($page - 1) * self::PAGE_SIZE;
        $rows = Db::all(
            'SELECT ' . self::USER_COLS . self::WITH_SESSIONS . ' FROM users u' . $w . ' ORDER BY u.id DESC LIMIT ' . self::PAGE_SIZE . ' OFFSET ' . $off,
            array_merge([time()], $p)
        );
        Http::send(200, ['total' => $total, 'page' => $page, 'pageSize' => self::PAGE_SIZE, 'users' => array_map([self::class, 'userJson'], $rows)]);
    }

    public static function user(): void
    {
        self::reader();
        $id = self::intId($_GET['id'] ?? null);
        $u = self::loadUser($id);
        $sessions = Db::all(
            'SELECT id, label, user_agent, ip, last_seen_at, created_at FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY last_seen_at DESC LIMIT 100',
            [$id, time()]
        );
        $reqs = Db::all(self::REQ_SQL . ' WHERE r.user_id = ? ORDER BY r.id DESC LIMIT 50', [$id]);
        Http::send(200, [
            'user' => self::userJson($u) + ['roleGrantedAt' => self::iso($u['role_granted_at'])],
            'sessions' => array_map(static fn (array $s) => [
                'id' => (string) $s['id'],
                'label' => (string) $s['label'],
                'userAgent' => (string) $s['user_agent'],
                'ip' => $s['ip'] !== null ? (string) $s['ip'] : null,
                'lastSeenAt' => gmdate('c', (int) $s['last_seen_at']),
                'createdAt' => gmdate('c', (int) $s['created_at']),
            ], $sessions),
            'requests' => array_map([self::class, 'requestRow'], $reqs),
        ]);
    }

    public static function requests(): void
    {
        self::reader();
        $status = $_GET['status'] ?? 'pending';
        if (!is_string($status) || !in_array($status, ['pending', 'approved', 'rejected', 'all'], true)) {
            Validation::fail('status', 'Estado no válido.');
        }
        $rows = $status === 'all'
            ? Db::all(self::REQ_SQL . ' ORDER BY r.id DESC LIMIT 200')
            : Db::all(self::REQ_SQL . ' WHERE r.status = ? ORDER BY r.id DESC LIMIT 200', [$status]);
        Http::send(200, ['requests' => array_map([self::class, 'requestRow'], $rows)]);
    }

    public static function audit(): void
    {
        self::reader();
        $page = self::page();
        $total = (int) (Db::one('SELECT COUNT(*) AS n FROM audit_log')['n'] ?? 0);
        $rows = Db::all(
            'SELECT a.id, a.actor_id, a.action, a.target_user_id, a.detail, a.created_at, ua.email AS actor_email, ut.email AS target_email
             FROM audit_log a LEFT JOIN users ua ON ua.id = a.actor_id LEFT JOIN users ut ON ut.id = a.target_user_id
             ORDER BY a.id DESC LIMIT ' . self::PAGE_SIZE . ' OFFSET ' . (($page - 1) * self::PAGE_SIZE)
        );
        $who = static fn (mixed $id, mixed $email): ?array => $id === null ? null : ['id' => (int) $id, 'email' => $email !== null ? (string) $email : null];
        Http::send(200, [
            'total' => $total, 'page' => $page, 'pageSize' => self::PAGE_SIZE,
            'entries' => array_map(static fn (array $r) => [
                'id' => (int) $r['id'],
                'actor' => $who($r['actor_id'], $r['actor_email']),
                'action' => (string) $r['action'],
                'target' => $who($r['target_user_id'], $r['target_email']),
                'detail' => $r['detail'] !== null ? (json_decode((string) $r['detail'], true) ?? (string) $r['detail']) : null,
                'createdAt' => gmdate('c', (int) $r['created_at']),
            ], $rows),
        ]);
    }

    // ---------- Acciones (POST, con contraseña) ----------

    public static function setRole(): void
    {
        [$admin, $b] = self::writer();
        $id = self::intId($b['id'] ?? null);
        $role = $b['role'] ?? null;
        if (!is_string($role) || !in_array($role, Roles::ALL, true)) {
            Validation::fail('role', 'Rol no válido.');
        }
        if ($role === Roles::ADMIN) {
            throw new ApiError(403, 'forbidden', 'El rol de administrador solo se concede por línea de órdenes en el servidor.');
        }
        if ($id === (int) $admin['id']) {
            throw new ApiError(403, 'forbidden', 'No puedes cambiar tu propio rol.');
        }
        Db::transaction(static function () use ($id, $role, $admin): void {
            $t = Db::lockUser($id);
            if (!$t) {
                throw new ApiError(404, 'user_not_found', 'No existe esa cuenta.');
            }
            $from = Roles::of($t);
            if ($from === Roles::ADMIN) {
                throw new ApiError(403, 'forbidden', 'El rol de administrador solo se quita por línea de órdenes en el servidor.');
            }
            if ($from !== $role) {
                Db::q('UPDATE users SET role = ?, role_granted_at = ?, role_granted_by = ?, updated_at = ? WHERE id = ?', [$role, time(), $admin['id'], time(), $id]);
                Roles::audit((int) $admin['id'], 'user_role', $id, ['from' => $from, 'to' => $role]);
            }
        });
        Http::send(200, ['user' => self::userJson(self::loadUser($id))]);
    }

    public static function verify(): void
    {
        [$admin, $b] = self::writer();
        $id = self::intId($b['id'] ?? null);
        Db::transaction(static function () use ($id, $admin): void {
            if (!Db::lockUser($id)) {
                throw new ApiError(404, 'user_not_found', 'No existe esa cuenta.');
            }
            $now = time();
            Db::q('UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?', [$now, $now, $id]);
            Roles::audit((int) $admin['id'], 'user_verify', $id);
        });
        Http::send(200, ['user' => self::userJson(self::loadUser($id))]);
    }

    public static function logoutAll(): void
    {
        [$admin, $b] = self::writer();
        $id = self::intId($b['id'] ?? null);
        $closed = Db::transaction(static function () use ($id, $admin): int {
            if (!Db::lockUser($id)) {
                throw new ApiError(404, 'user_not_found', 'No existe esa cuenta.');
            }
            $n = (int) (Db::one('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?', [$id])['n'] ?? 0);
            Sessions::destroyAll($id);
            Roles::audit((int) $admin['id'], 'user_logout_all', $id, ['closed' => $n]);
            return $n;
        });
        Http::send(200, ['ok' => true, 'closed' => $closed]);
    }

    public static function decide(): void
    {
        [$admin, $b] = self::writer();
        $id = self::intId($b['id'] ?? null);
        if (!is_bool($b['approve'] ?? null)) {
            Validation::fail('approve', 'Indica si se aprueba o se rechaza.');
        }
        $approve = $b['approve'];
        $note = null;
        if (isset($b['note']) && $b['note'] !== '') {
            if (!is_string($b['note']) || mb_strlen($b['note']) > 500) {
                Validation::fail('note', 'La nota no puede superar los 500 caracteres.');
            }
            $note = trim(preg_replace('/[\x{00}-\x{08}\x{0B}\x{0C}\x{0E}-\x{1F}\x{7F}-\x{9F}]/u', '', $b['note']) ?? '');
            $note = $note === '' ? null : $note;
        }
        $target = Db::transaction(static function () use ($id, $approve, $note, $admin): array {
            $r = Db::one('SELECT * FROM educator_requests WHERE id = ?', [$id]);
            if (!$r) {
                throw new ApiError(404, 'request_not_found', 'No existe esa solicitud.');
            }
            $u = Db::lockUser((int) $r['user_id']);
            // Se relee bajo el bloqueo del usuario: dos decisiones simultáneas no pueden aplicarse las dos.
            $r = Db::one('SELECT * FROM educator_requests WHERE id = ?', [$id]);
            if (!$u || !$r || $r['status'] !== 'pending') {
                throw new ApiError(409, 'already_decided', 'Esa solicitud ya está resuelta.');
            }
            $now = time();
            Db::q(
                'UPDATE educator_requests SET status = ?, note = ?, decided_at = ?, decided_by = ? WHERE id = ?',
                [$approve ? 'approved' : 'rejected', $note, $now, $admin['id'], $id]
            );
            if ($approve && Roles::of($u) === Roles::USER) {
                Db::q('UPDATE users SET role = ?, role_granted_at = ?, role_granted_by = ?, updated_at = ? WHERE id = ?', [Roles::EDUCATOR, $now, $admin['id'], $now, $u['id']]);
            }
            Roles::audit((int) $admin['id'], $approve ? 'request_approve' : 'request_reject', (int) $u['id'], ['requestId' => $id]);
            return $u;
        });
        $to = (string) $target['email'];
        $name = $target['name'];
        $link = rtrim((string) Config::get('app_url'), '/') . ($approve ? '/educadores/' : '/');
        Http::defer(static function () use ($to, $name, $approve, $note, $link): void {
            [$subject, $text, $html] = MailTemplates::educatorDecision($name, $approve, $note, $link);
            Mailer::send($to, $subject, $text, $html);
        });
        $row = Db::one(self::REQ_SQL . ' WHERE r.id = ?', [$id]) ?? [];
        Http::send(200, ['request' => self::requestRow($row)]);
    }
}
