<?php
declare(strict_types=1);

namespace Lux;

/**
 * Sección de educadores: solicitud de acceso y catálogo de contenido.
 *
 * El contenido NO está en el repositorio público: vive en `educator_content_dir` (fuera de la web) y solo se
 * sirve tras comprobar el rol. El directorio tiene `index.json` (lista sin `body`) e `items/<id>.md` con
 * frontmatter (ver docs/PLAN_EDUCADORES.md). Solo se sirven ids que figuran en `index.json`, con formato estricto.
 */
final class Educator
{
    public const KINDS = ['topic', 'source', 'slides'];
    public const STATUSES = ['draft', 'review'];
    private const ID_RE = '/^[a-z0-9][a-z0-9_-]{0,63}$/D';

    // ---------- Solicitud ----------

    /** @return array<string,mixed> */
    public static function requestJson(array $r): array
    {
        return [
            'status' => (string) $r['status'],
            'institution' => (string) $r['institution'],
            'level' => (string) $r['level'],
            'reason' => (string) $r['reason'],
            'note' => $r['note'] !== null ? (string) $r['note'] : null,
            'createdAt' => gmdate('c', (int) $r['created_at']),
        ];
    }

    private static function verifiedUser(): array
    {
        $c = Sessions::require();
        Roles::requireReady();
        if ($c['user']['email_verified_at'] === null) {
            throw new ApiError(403, 'email_not_verified', 'Confirma tu correo para solicitar acceso de educador.');
        }
        return $c['user'];
    }

    public static function getRequest(): void
    {
        $u = self::verifiedUser();
        $r = Db::one('SELECT * FROM educator_requests WHERE user_id = ? ORDER BY id DESC LIMIT 1', [$u['id']]);
        Http::send(200, ['request' => $r ? self::requestJson($r) : null]);
    }

    private static function text(mixed $v, string $field, int $max): string
    {
        if (!is_string($v)) {
            Validation::fail($field, 'Este campo es obligatorio.');
        }
        // Controles (salvo saltos de línea y tabulaciones) y caracteres de formato invisibles fuera.
        $s = preg_replace('/[\x{00}-\x{08}\x{0B}\x{0C}\x{0E}-\x{1F}\x{7F}-\x{9F}\x{200B}-\x{200F}\x{202A}-\x{202E}\x{2060}-\x{2069}\x{FEFF}]/u', '', $v);
        if ($s === null) {
            Validation::fail($field, 'El texto no es válido.');
        }
        $s = trim($s);
        if ($s === '') {
            Validation::fail($field, 'Este campo es obligatorio.');
        }
        if (mb_strlen($s) > $max) {
            Validation::fail($field, "Máximo $max caracteres.");
        }
        return $s;
    }

    public static function postRequest(): void
    {
        $u = self::verifiedUser();
        if (Roles::of($u) !== Roles::USER) {
            throw new ApiError(409, 'already_educator', 'Tu cuenta ya tiene acceso a la sección de educadores.');
        }
        $b = Http::body();
        RateLimit::hit('educator_request', (string) $u['id']); // 3/día por cuenta
        $inst = self::text($b['institution'] ?? null, 'institution', 190);
        $level = self::text($b['level'] ?? null, 'level', 60);
        $reason = self::text($b['reason'] ?? null, 'reason', 2000);

        $id = (int) $u['id'];
        $row = Db::transaction(static function () use ($id, $inst, $level, $reason): array {
            $cur = Db::lockUser($id);
            if (!$cur || Roles::of($cur) !== Roles::USER) {
                throw new ApiError(409, 'already_educator', 'Tu cuenta ya tiene acceso a la sección de educadores.');
            }
            // Una sola solicitud pendiente por cuenta (MySQL no tiene índices únicos parciales: se comprueba bajo el bloqueo del usuario).
            if (Db::one("SELECT id FROM educator_requests WHERE user_id = ? AND status = 'pending'", [$id])) {
                throw new ApiError(409, 'request_pending', 'Ya tienes una solicitud pendiente.');
            }
            Db::q(
                "INSERT INTO educator_requests (user_id, institution, level, reason, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)",
                [$id, $inst, $level, $reason, time()]
            );
            $rid = (int) Db::pdo()->lastInsertId();
            Roles::audit($id, 'educator_request', $id, ['requestId' => $rid]);
            return Db::one('SELECT * FROM educator_requests WHERE id = ?', [$rid]) ?? [];
        });

        $to = Roles::adminEmails();
        $email = (string) $u['email'];
        $link = rtrim((string) Config::get('app_url'), '/') . '/admin/';
        if ($to) {
            Http::defer(static function () use ($to, $email, $inst, $level, $reason, $link): void {
                [$subject, $text, $html] = MailTemplates::educatorRequestToAdmin($email, $inst, $level, $reason, $link);
                foreach ($to as $addr) {
                    Mailer::send($addr, $subject, $text, $html);
                }
            });
        }
        Http::send(201, ['request' => self::requestJson($row)]);
    }

    // ---------- Contenido ----------

    private static function reader(): array
    {
        $c = Roles::requireRole(Roles::EDUCATOR, Roles::ADMIN);
        RateLimit::hit('educator_read', (string) $c['user']['id']);
        return $c['user'];
    }

    private static function dir(): ?string
    {
        $d = Config::path((string) Config::get('educator_content_dir', 'educator-content.example'));
        $real = $d !== null ? realpath($d) : false;
        return $real !== false && is_dir($real) ? $real : null;
    }

    /** @return list<array<string,mixed>> entradas válidas de index.json, sin `body` */
    private static function index(): array
    {
        $dir = self::dir();
        $file = $dir !== null ? $dir . '/index.json' : null;
        if ($file === null || !is_file($file)) {
            return [];
        }
        $raw = file_get_contents($file);
        $data = $raw === false ? null : json_decode($raw, true);
        $list = is_array($data) && isset($data['items']) && is_array($data['items']) ? $data['items'] : (is_array($data) ? $data : []);
        $out = [];
        foreach ($list as $e) {
            if (!is_array($e) || !is_string($e['id'] ?? null) || !preg_match(self::ID_RE, $e['id'])) {
                continue;
            }
            $kind = $e['kind'] ?? null;
            if (!in_array($kind, self::KINDS, true)) {
                continue;
            }
            $tags = [];
            foreach (is_array($e['tags'] ?? null) ? $e['tags'] : [] as $t) {
                if (is_string($t) && $t !== '') {
                    $tags[] = $t;
                }
            }
            $out[$e['id']] = [
                'id' => $e['id'],
                'kind' => $kind,
                'title' => (string) ($e['title'] ?? $e['id']),
                'summary' => (string) ($e['summary'] ?? ''),
                'tags' => $tags,
                'status' => in_array($e['status'] ?? null, self::STATUSES, true) ? $e['status'] : 'draft',
                'updatedAt' => (string) ($e['updatedAt'] ?? ''),
            ];
        }
        return array_values($out);
    }

    public static function catalog(): void
    {
        self::reader();
        Http::send(200, ['items' => self::index()]);
    }

    public static function item(): void
    {
        self::reader();
        $id = $_GET['id'] ?? null;
        if (!is_string($id) || !preg_match(self::ID_RE, $id)) {
            Validation::fail('id', 'El identificador no es válido.');
        }
        $meta = null;
        foreach (self::index() as $e) {
            if ($e['id'] === $id) {
                $meta = $e;
            }
        }
        $dir = self::dir();
        $path = $dir !== null ? realpath($dir . '/items/' . $id . '.md') : false;
        // El id ya está validado y figura en el índice; aun así se exige que el fichero real quede dentro de items/.
        if ($meta === null || $dir === null || $path === false || !str_starts_with($path, $dir . DIRECTORY_SEPARATOR . 'items' . DIRECTORY_SEPARATOR) || !is_file($path)) {
            throw new ApiError(404, 'not_found', 'No existe ese contenido.');
        }
        $raw = file_get_contents($path);
        if ($raw === false || strlen($raw) > 2 * 1024 * 1024) {
            throw new ApiError(404, 'not_found', 'No existe ese contenido.');
        }
        [$front, $body] = self::splitFrontmatter($raw);
        Http::send(200, ['item' => $meta + ['body' => $body, 'sources' => $front['sources']]]);
    }

    /**
     * Frontmatter mínimo: solo `sources:` (líneas `- Etiqueta | https://url`) importa aquí; el resto de metadatos
     * vienen de index.json. Sin frontmatter, todo el fichero es el cuerpo.
     *
     * @return array{0:array{sources:list<array{label:string,url:string}>},1:string}
     */
    public static function splitFrontmatter(string $raw): array
    {
        $raw = str_replace("\r\n", "\n", $raw);
        $front = ['sources' => []];
        if (!str_starts_with($raw, "---\n")) {
            return [$front, $raw];
        }
        $end = strpos($raw, "\n---\n", 3);
        if ($end === false) {
            return [$front, $raw];
        }
        $head = substr($raw, 4, $end - 4);
        $body = ltrim(substr($raw, $end + 5), "\n");
        $inSources = false;
        foreach (explode("\n", $head) as $line) {
            if (preg_match('/^sources:\s*$/', $line)) {
                $inSources = true;
            } elseif ($inSources && preg_match('/^\s+-\s+(.+?)\s*\|\s*(\S+)\s*$/u', $line, $m)) {
                // Solo http(s): la URL acaba en un enlace del cliente.
                if (preg_match('~^https?://~i', $m[2])) {
                    $front['sources'][] = ['label' => $m[1], 'url' => $m[2]];
                }
            } elseif (!preg_match('/^\s/', $line)) {
                $inSources = false;
            }
        }
        return [$front, $body];
    }
}
