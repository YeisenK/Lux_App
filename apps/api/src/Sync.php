<?php
declare(strict_types=1);

namespace Lux;

/**
 * Sincronización de datos personales.
 * Cada registro es (user_id, table, key) con `data` JSON. Gana la escritura con mayor updatedAt;
 * a igualdad gana el servidor. Los borrados son tombstones que conservan su rev.
 */
final class Sync
{
    /** Lista blanca de tablas sincronizables (las de Dexie con datos personales y `local` para localStorage). */
    public const TABLES = [
        'bookmarks', 'history', 'readingPosition', 'settings', 'repositories', 'dailyFavorites', 'dailyHistory',
        'routines', 'routineLog', 'prayerFavorites', 'novenaProgress', 'rosarySessions', 'prayerHistory',
        'importedBooks', 'annotations', 'userCollections', 'diaryEntries', 'luxFavorites', 'saintCompanions', 'memorials', 'local',
    ];

    private const KEY_MAX = 190;

    /** GET /api/sync?since=<rev> */
    public static function pull(): void
    {
        $uid = (int) Sessions::require()['user']['id'];
        $since = 0;
        if (isset($_GET['since']) && $_GET['since'] !== '') {
            if (!is_string($_GET['since']) || !ctype_digit($_GET['since']) || strlen($_GET['since']) > 15) {
                Validation::fail('since', 'El parámetro since debe ser un número de revisión.');
            }
            $since = (int) $_GET['since'];
        }
        $limit = max(1, (int) Config::get('limits.page_size'));
        // Primero la revisión actual y después los registros hasta ella: así nunca se salta ninguno.
        $top = (int) (Db::one('SELECT rev FROM users WHERE id = ?', [$uid])['rev'] ?? 0);
        $rows = Db::all(
            'SELECT tbl, rkey, data, updated_at, deleted, rev FROM records
             WHERE user_id = ? AND rev > ? AND rev <= ? ORDER BY rev ASC LIMIT ' . ($limit + 1),
            [$uid, $since, $top]
        );
        $more = count($rows) > $limit;
        if ($more) {
            array_pop($rows);
        }
        // `data` se guardó ya serializado por json_encode al subirlo: se inserta tal cual en la respuesta.
        // Volver a decodificarlo costaría CPU (y permitiría el DoS por colisiones de hash con datos guardados).
        $enc = static fn (mixed $v): string => json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
        $records = array_map(static fn (array $r): string => '{"table":' . $enc((string) $r['tbl'])
            . ',"key":' . $enc((string) $r['rkey'])
            . ',"data":' . ($r['deleted'] || $r['data'] === null ? 'null' : (string) $r['data'])
            . ',"updatedAt":' . (int) $r['updated_at']
            . ',"deleted":' . ($r['deleted'] ? 'true' : 'false')
            . ',"rev":' . (int) $r['rev'] . '}', $rows);
        $rev = $more ? (int) end($rows)['rev'] : $top;
        Http::sendJsonRaw(200, '{"records":[' . implode(',', $records) . '],"rev":' . $rev . ',"more":' . ($more ? 'true' : 'false') . '}');
    }

    /** POST /api/sync */
    public static function push(): void
    {
        $uid = (int) Sessions::require()['user']['id'];
        $body = Http::body(false, (int) Config::get('limits.sync_body_bytes'));
        $changes = $body->changes ?? null;
        if (!is_array($changes)) {
            Validation::fail('changes', 'Falta la lista de cambios.');
        }
        if (count($changes) > (int) Config::get('limits.sync_changes')) {
            throw new ApiError(413, 'too_many_changes', 'Demasiados cambios en una sola petición.');
        }

        $result = Db::transaction(static function () use ($uid, $changes): array {
            $user = Db::lockUser($uid);
            if (!$user) {
                throw new ApiError(401, 'unauthenticated', 'Necesitas iniciar sesión.');
            }
            $rev = (int) $user['rev'];
            $used = (int) (Db::one('SELECT COALESCE(SUM(size), 0) AS s FROM records WHERE user_id = ?', [$uid])['s'] ?? 0);
            $quota = (int) Config::get('quota_bytes');
            $maxRec = (int) Config::get('limits.record_bytes');
            $future = (time() + 86400) * 1000;
            $applied = 0;
            $rejected = [];

            foreach ($changes as $ch) {
                $table = is_object($ch) && is_string($ch->table ?? null) ? $ch->table : '';
                $kRaw = is_object($ch) ? ($ch->key ?? null) : null;
                $key = is_int($kRaw) ? (string) $kRaw : (is_string($kRaw) ? $kRaw : '');
                $rej = static function (string $reason) use (&$rejected, $table, $key): void {
                    $rejected[] = ['table' => $table, 'key' => $key, 'reason' => $reason];
                };
                if (!is_object($ch)) {
                    $rej('invalid');
                    continue;
                }
                if (!in_array($table, self::TABLES, true)) {
                    $rej('table_not_allowed');
                    continue;
                }
                if ($key === '' || strlen($key) > self::KEY_MAX) {
                    $rej('invalid_key');
                    continue;
                }
                $ua = $ch->updatedAt ?? null;
                if (is_float($ua) && floor($ua) === $ua && abs($ua) < 9e15) {
                    $ua = (int) $ua;
                }
                if (!is_int($ua) || $ua <= 0) {
                    $rej('invalid_updatedAt');
                    continue;
                }
                if ($ua > $future) {
                    $rej('updatedAt_in_future');
                    continue;
                }
                $deleted = $ch->deleted ?? false;
                if (!is_bool($deleted)) {
                    $rej('invalid');
                    continue;
                }
                $json = null;
                if (!$deleted) {
                    if (!property_exists($ch, 'data') || $ch->data === null) {
                        $rej('invalid_data');
                        continue;
                    }
                    $json = json_encode($ch->data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                    if ($json === false) {
                        $rej('invalid_data');
                        continue;
                    }
                    if (strlen($json) > $maxRec) {
                        $rej('too_large');
                        continue;
                    }
                }
                $size = ($json === null ? 0 : strlen($json)) + strlen($key) + strlen($table);

                $old = Db::one('SELECT updated_at, size FROM records WHERE user_id = ? AND tbl = ? AND rkey = ?', [$uid, $table, $key]);
                if ($old && $ua <= (int) $old['updated_at']) {
                    $rej('stale'); // gana el servidor (más reciente o empate)
                    continue;
                }
                $delta = $size - ($old ? (int) $old['size'] : 0);
                if ($delta > 0 && $used + $delta > $quota) {
                    $rej('quota_exceeded');
                    continue;
                }
                $rev++;
                if ($old) {
                    Db::q(
                        'UPDATE records SET data = ?, updated_at = ?, deleted = ?, rev = ?, size = ? WHERE user_id = ? AND tbl = ? AND rkey = ?',
                        [$json, $ua, $deleted ? 1 : 0, $rev, $size, $uid, $table, $key]
                    );
                } else {
                    Db::q(
                        'INSERT INTO records (user_id, tbl, rkey, data, updated_at, deleted, rev, size) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                        [$uid, $table, $key, $json, $ua, $deleted ? 1 : 0, $rev, $size]
                    );
                }
                $used += $delta;
                $applied++;
            }
            if ($applied > 0) {
                Db::q('UPDATE users SET rev = ?, updated_at = ? WHERE id = ?', [$rev, time(), $uid]);
            }
            return ['rev' => $rev, 'applied' => $applied, 'rejected' => $rejected];
        });
        Http::send(200, $result);
    }
}
