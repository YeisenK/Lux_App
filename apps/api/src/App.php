<?php
declare(strict_types=1);

namespace Lux;

/** Arranque y enrutado de la API. */
final class App
{
    public static function boot(string $root): void
    {
        spl_autoload_register(static function (string $class) use ($root): void {
            if (str_starts_with($class, 'Lux\\')) {
                $f = $root . '/src/' . substr($class, 4) . '.php';
                if (is_file($f)) {
                    require $f;
                }
            }
        });
        mb_internal_encoding_safe();
        ini_set('display_errors', '0');
        ini_set('log_errors', '1');
        Config::load($root);
        if (Config::isDev()) {
            error_reporting(E_ALL);
        }
        // Cada aviso/error de PHP queda en el log, nunca en la respuesta.
        set_error_handler(static function (int $no, string $str, string $file, int $line): bool {
            Log::error("PHP[$no] $str en " . basename($file) . ":$line");
            return true;
        });
    }

    /** @return array<string,array<string,callable>> ruta => método => manejador */
    private static function routes(): array
    {
        return [
            '/health' => ['GET' => [self::class, 'health']],
            '/auth/register' => ['POST' => [Auth::class, 'register']],
            '/auth/login' => ['POST' => [Auth::class, 'login']],
            '/auth/logout' => ['POST' => [Auth::class, 'logout']],
            '/auth/logout-all' => ['POST' => [Auth::class, 'logoutAll']],
            '/auth/me' => ['GET' => [Auth::class, 'me']],
            '/auth/verify' => ['POST' => [Auth::class, 'verifyEmail']],
            '/auth/resend-verification' => ['POST' => [Auth::class, 'resendVerification']],
            '/auth/forgot' => ['POST' => [Auth::class, 'forgot']],
            '/auth/reset' => ['POST' => [Auth::class, 'reset']],
            '/auth/change-password' => ['POST' => [Auth::class, 'changePassword']],
            '/account/password' => ['POST' => [Auth::class, 'changePassword']],
            '/account/sessions' => ['GET' => [Auth::class, 'sessions']],
            '/account' => ['DELETE' => [Auth::class, 'deleteAccount']],
            '/educator/request' => ['GET' => [Educator::class, 'getRequest'], 'POST' => [Educator::class, 'postRequest']],
            '/educator/catalog' => ['GET' => [Educator::class, 'catalog']],
            '/educator/item' => ['GET' => [Educator::class, 'item']],
            '/admin/stats' => ['GET' => [AdminPanel::class, 'stats']],
            '/admin/users' => ['GET' => [AdminPanel::class, 'users']],
            '/admin/user' => ['GET' => [AdminPanel::class, 'user']],
            '/admin/user/role' => ['POST' => [AdminPanel::class, 'setRole']],
            '/admin/user/verify' => ['POST' => [AdminPanel::class, 'verify']],
            '/admin/user/logout-all' => ['POST' => [AdminPanel::class, 'logoutAll']],
            '/admin/requests' => ['GET' => [AdminPanel::class, 'requests']],
            '/admin/request/decide' => ['POST' => [AdminPanel::class, 'decide']],
            '/admin/audit' => ['GET' => [AdminPanel::class, 'audit']],
            '/sync' => ['GET' => [Sync::class, 'pull'], 'POST' => [Sync::class, 'push']],
        ];
    }

    /** Rutas permitidas mientras la sesión tenga pendiente el cambio de contraseña obligatorio. */
    public const PASSWORD_CHANGE_ROUTES = ['/health', '/auth/me', '/auth/logout', '/auth/logout-all', '/auth/change-password'];

    /**
     * Con `users.must_change_password` activo (contraseña temporal puesta por un administrador), la sesión solo sirve
     * para ver quién es, cerrar sesión y cambiar la contraseña: todo lo demás responde 403 `password_change_required`.
     */
    private static function mustChangeGate(string $path): void
    {
        if (in_array($path, self::PASSWORD_CHANGE_ROUTES, true)) {
            return;
        }
        $c = Sessions::current();
        if ($c !== null && (int) ($c['user']['must_change_password'] ?? 0) === 1) {
            throw new ApiError(403, 'password_change_required', 'Tienes que cambiar tu contraseña antes de continuar.');
        }
    }

    public static function health(): void
    {
        try {
            Db::one('SELECT 1 AS ok FROM users LIMIT 1'); // comprueba también que el esquema está creado
        } catch (\Throwable $e) {
            Log::error('health: la base de datos no responde', $e);
            Http::send(503, ['ok' => false, 'db' => false]);
            return;
        }
        Http::send(200, ['ok' => true, 'db' => true]);
    }

    public static function run(): void
    {
        ob_start();
        try {
            Http::guard();
            $routes = self::routes();
            $path = Http::path();
            if (!isset($routes[$path])) {
                throw new ApiError(404, 'not_found', 'Ruta no encontrada.');
            }
            $method = Http::method();
            if ($method === 'HEAD') {
                $method = 'GET';
            }
            $handler = $routes[$path][$method] ?? null;
            if ($handler === null) {
                throw new ApiError(405, 'method_not_allowed', 'Método no permitido.', [], ['Allow' => implode(', ', array_keys($routes[$path]))]);
            }
            self::mustChangeGate($path);
            $handler();
        } catch (ApiError $e) {
            Db::rollback();
            ob_clean();
            Http::error($e);
        } catch (\Throwable $e) {
            Db::rollback();
            Log::error('Error no controlado en ' . Http::method() . ' ' . Http::path(), $e);
            ob_clean();
            $extra = Config::isDev() ? ['detail' => $e->getMessage()] : [];
            Http::error(new ApiError(500, 'server_error', 'Error interno del servidor.', $extra));
        }
        ob_end_flush();
        Http::finish();
    }
}

function mb_internal_encoding_safe(): void
{
    if (function_exists('mb_internal_encoding')) {
        mb_internal_encoding('UTF-8');
    }
}
