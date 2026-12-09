<?php
declare(strict_types=1);

namespace Lux;

/**
 * Configuración. Se busca, por este orden:
 *  1. variable de entorno LUX_CONFIG (ruta a un fichero PHP que devuelve un array);
 *  2. ../../lux-config/config.local.php respecto a la raíz de la API (fuera de public_html en Hostinger);
 *  3. config.local.php en la raíz de la API (desarrollo, ignorado por git);
 *  4. variables de entorno LUX_* (si no hay ningún fichero).
 */
final class Config
{
    /** @var array<string,mixed> */
    private static array $c = [];
    private static string $root = '';
    private static ?string $source = null;

    public static function defaults(): array
    {
        return [
            'env' => 'production',           // 'production' | 'development'
            'app_url' => 'http://localhost:3000',
            'allowed_origins' => [],
            'setup_token' => '',
            'log_file' => null,
            'quota_bytes' => 50 * 1024 * 1024,
            // Contenido para educadores (index.json + items/<id>.md). Fuera de la web y del repositorio público;
            // por defecto, el contenido de PRUEBA del repositorio. Relativa a la raíz de la API, o absoluta.
            'educator_content_dir' => 'educator-content.example',
            'admin_notify_email' => null,    // correo extra para avisar de solicitudes (además de los administradores)
            'cookie_secure' => null,         // null = automático (Secure salvo en localhost por loopback)
            'ip_header' => null,             // p. ej. 'HTTP_CF_CONNECTING_IP' detrás de Cloudflare
            // Solo se lee `ip_header` si la conexión viene de uno de estos rangos (CIDR) o de 'cloudflare';
            // vacío = no se confía en ninguno (se usa REMOTE_ADDR); ['*'] = en todos (solo si el servidor
            // no es accesible sin pasar por el proxy).
            'trusted_proxies' => [],
            'cookie_path' => '/',            // p. ej. '/lux/' si la app vive en una subcarpeta
            // Orígenes de la app nativa (Capacitor). Solo reciben CORS sin credenciales: se autentican con Bearer.
            'native_origins' => ['https://localhost', 'capacitor://localhost'],
            'db' => [
                'driver' => 'mysql', 'host' => 'localhost', 'port' => 3306, 'name' => '',
                'user' => '', 'pass' => '', 'charset' => 'utf8mb4', 'path' => null,
            ],
            'mail' => [
                'driver' => 'smtp',          // 'smtp' | 'file'
                'from' => 'no-reply@localhost', 'from_name' => 'Lux',
                'smtp_host' => '', 'smtp_port' => 465, 'smtp_secure' => 'ssl', // 'ssl' | 'tls' | 'none'
                'smtp_user' => '', 'smtp_pass' => '', 'smtp_timeout' => 15,
                'dir' => null,               // directorio del modo «file»
            ],
            'password' => [
                'algo' => 'auto',            // 'auto' | 'argon2id' | 'bcrypt'
                'bcrypt_cost' => 12,
                'argon2_memory' => 65536, 'argon2_time' => 4, 'argon2_threads' => 1,
                'min_length' => 8, 'max_length' => 128,
            ],
            'session' => [
                'ttl_remember' => 30 * 86400,   // inactividad máxima con «recordarme»
                'ttl_session' => 86400,         // sin «recordarme»
                'absolute_max' => 180 * 86400,  // tope absoluto
                'touch_interval' => 300,        // cada cuánto se renueva al usarla
            ],
            'tokens' => ['verify_ttl' => 86400, 'reset_ttl' => 3600],
            // [intentos, ventana en segundos]
            'rate_limits' => [
                'login_ip' => [30, 900], 'login_email' => [8, 900],
                'register_ip' => [10, 3600],
                'forgot_ip' => [10, 3600], 'forgot_email' => [3, 3600],
                'resend_user' => [3, 3600], 'resend_cooldown' => [1, 60],
                'password_user' => [10, 900], 'reset_ip' => [20, 900], 'verify_ip' => [30, 900],
                'educator_request' => [3, 86400],                   // por cuenta
                'educator_read' => [120, 60],                      // catálogo y fichas, por cuenta
                'admin_read' => [300, 60], 'admin_write' => [60, 3600], // /admin/*, por administrador
                'setup_ip' => [10, 3600],    // intentos fallidos de install.php
            ],
            'limits' => [
                'record_bytes' => 256 * 1024, 'sync_body_bytes' => 2 * 1024 * 1024,
                'sync_changes' => 1000, 'page_size' => 500, 'body_bytes' => 64 * 1024,
                'json_object_keys' => 5000,  // claves por objeto JSON (evita DoS por colisiones de hash)
            ],
        ];
    }

    public static function load(string $root): void
    {
        self::$root = $root;
        $explicit = getenv('LUX_CONFIG');
        $candidates = [];
        if ($explicit !== false && $explicit !== '') {
            if (!is_file($explicit)) {
                throw new \RuntimeException("LUX_CONFIG apunta a un fichero que no existe: $explicit");
            }
            $candidates[] = $explicit;
        }
        $candidates[] = $root . '/../../lux-config/config.local.php';
        // API en una subcarpeta (public_html/lux/api): la configuración va junto a public_html, fuera de la web.
        $candidates[] = $root . '/../../../lux-config/config.local.php';
        $candidates[] = $root . '/config.local.php';
        $user = null;
        foreach ($candidates as $f) {
            if (is_file($f)) {
                $user = require $f;
                self::$source = $f;
                break;
            }
        }
        if (!is_array($user)) {
            $user = self::fromEnv();
            self::$source = 'env';
        }
        self::$c = array_replace_recursive(self::defaults(), $user);
    }

    /** Fija la configuración directamente (útil para scripts y pruebas). */
    public static function set(array $user, string $root = ''): void
    {
        self::$root = $root;
        self::$c = array_replace_recursive(self::defaults(), $user);
    }

    private static function fromEnv(): array
    {
        $out = [];
        $map = [
            'LUX_ENV' => ['env'], 'LUX_APP_URL' => ['app_url'], 'LUX_SETUP_TOKEN' => ['setup_token'],
            'LUX_LOG_FILE' => ['log_file'], 'LUX_QUOTA_BYTES' => ['quota_bytes', 'int'],
            'LUX_DB_DRIVER' => ['db', 'driver'], 'LUX_DB_HOST' => ['db', 'host'], 'LUX_DB_PORT' => ['db', 'port', 'int'],
            'LUX_DB_NAME' => ['db', 'name'], 'LUX_DB_USER' => ['db', 'user'], 'LUX_DB_PASS' => ['db', 'pass'],
            'LUX_DB_PATH' => ['db', 'path'],
            'LUX_MAIL_DRIVER' => ['mail', 'driver'], 'LUX_MAIL_FROM' => ['mail', 'from'], 'LUX_MAIL_FROM_NAME' => ['mail', 'from_name'],
            'LUX_MAIL_DIR' => ['mail', 'dir'], 'LUX_SMTP_HOST' => ['mail', 'smtp_host'], 'LUX_SMTP_PORT' => ['mail', 'smtp_port', 'int'],
            'LUX_SMTP_SECURE' => ['mail', 'smtp_secure'], 'LUX_SMTP_USER' => ['mail', 'smtp_user'], 'LUX_SMTP_PASS' => ['mail', 'smtp_pass'],
        ];
        foreach ($map as $env => $spec) {
            $v = getenv($env);
            if ($v === false) {
                continue;
            }
            if (end($spec) === 'int') {
                array_pop($spec);
                $v = (int) $v;
            }
            if (count($spec) === 1) {
                $out[$spec[0]] = $v;
            } else {
                $out[$spec[0]][$spec[1]] = $v;
            }
        }
        $o = getenv('LUX_ALLOWED_ORIGINS');
        if ($o !== false) {
            $out['allowed_origins'] = array_values(array_filter(array_map('trim', explode(',', $o))));
        }
        return $out;
    }

    public static function root(): string
    {
        return self::$root;
    }

    public static function source(): ?string
    {
        return self::$source;
    }

    public static function get(string $path, mixed $default = null): mixed
    {
        $v = self::$c;
        foreach (explode('.', $path) as $p) {
            if (!is_array($v) || !array_key_exists($p, $v)) {
                return $default;
            }
            $v = $v[$p];
        }
        return $v;
    }

    public static function isDev(): bool
    {
        return self::get('env') === 'development';
    }

    /** Resuelve rutas relativas respecto a la raíz de la API. */
    public static function path(?string $p): ?string
    {
        if ($p === null || $p === '') {
            return null;
        }
        if ($p[0] === '/' || preg_match('~^[A-Za-z]:[\\\\/]~', $p)) {
            return $p;
        }
        return self::$root . '/' . $p;
    }
}
