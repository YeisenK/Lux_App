<?php
declare(strict_types=1);

// Instalador: crea o actualiza las tablas (migraciones idempotentes).
// Protegido por `setup_token` de la configuración: sin él, se niega a ejecutarse.
// Uso: https://tu-dominio/api/install.php?token=...   (y bórralo después)

$root = is_dir(__DIR__ . '/src') ? __DIR__ : dirname(__DIR__);
require_once $root . '/src/App.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
header('Referrer-Policy: no-referrer');

function lux_install_out(int $status, array $data): never
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    exit;
}

try {
    Lux\App::boot($root);
    $expected = (string) Lux\Config::get('setup_token', '');
    if (strlen($expected) < 16) {
        lux_install_out(403, [
            'error' => 'setup_disabled',
            'message' => 'El instalador está desactivado: define setup_token (mínimo 16 caracteres) en la configuración.',
        ]);
    }
    $given = $_SERVER['HTTP_X_SETUP_TOKEN'] ?? ($_GET['token'] ?? '');
    $given = is_string($given) ? $given : '';
    // Límite de intentos fallidos por IP (si la tabla aún no existe, en la primera instalación, no hay límite).
    $ipKey = 'setup:' . Lux\Http::ipKey();
    try {
        $retry = Lux\RateLimit::limited('setup_ip', $ipKey);
    } catch (Throwable) {
        $retry = null;
    }
    if ($retry !== null) {
        header('Retry-After: ' . $retry);
        lux_install_out(429, ['error' => 'rate_limited', 'message' => 'Demasiados intentos. Inténtalo más tarde.']);
    }
    if (!hash_equals($expected, $given)) {
        try {
            Lux\RateLimit::record('setup_ip', $ipKey);
        } catch (Throwable) {
            // sin tabla rate_limits todavía
        }
        usleep(500000);
        lux_install_out(403, ['error' => 'forbidden', 'message' => 'Token de instalación incorrecto.']);
    }
    $applied = Lux\Migrator::run($root . '/migrations');
    lux_install_out(200, [
        'ok' => true,
        'driver' => Lux\Db::driver(),
        'applied' => $applied,
        'message' => $applied ? 'Migraciones aplicadas.' : 'La base de datos ya estaba al día.',
        'aviso' => 'Borra install.php del servidor o cambia el setup_token cuando termines.',
    ]);
} catch (Throwable $e) {
    Lux\Log::error('install.php falló', $e);
    lux_install_out(500, ['error' => 'server_error', 'message' => 'No se pudo completar la instalación. Revisa el log.']);
}
