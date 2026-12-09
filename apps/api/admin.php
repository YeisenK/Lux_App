<?php
declare(strict_types=1);

// Administración de cuentas desde la línea de comandos (solo CLI; por web da 404 y el .htaccess lo bloquea).
//
//   php admin.php user:set-password <correo> --temporary [--verify] [--config=ruta]   (lee la contraseña de STDIN)
//   php admin.php user:verify <correo> [--config=ruta]
//   php admin.php user:set-role <correo> <user|educator|admin> [--config=ruta]   (único modo de crear un administrador)
//
// Ejemplo: printf '%s' 'Contraseña-temporal-1' | php admin.php user:set-password ana@example.com --temporary --verify
// La contraseña nunca va en la línea de órdenes (quedaría en el historial y en la lista de procesos).

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

$args = [];
$flags = [];
foreach (array_slice($argv, 1) as $a) {
    if (str_starts_with($a, '--config=')) {
        putenv('LUX_CONFIG=' . substr($a, 9));
    } elseif (str_starts_with($a, '--')) {
        $flags[substr($a, 2)] = true;
    } else {
        $args[] = $a;
    }
}

function lux_admin_usage(): never
{
    fwrite(STDERR, "Uso:\n"
        . "  php admin.php user:set-password <correo> --temporary [--verify]   (contraseña por STDIN)\n"
        . "  php admin.php user:verify <correo>\n"
        . "  php admin.php user:set-role <correo> <user|educator|admin>\n");
    exit(2);
}

$root = __DIR__;
require_once $root . '/src/App.php';
try {
    Lux\App::boot($root);
    $cmd = $args[0] ?? '';
    $email = $args[1] ?? '';
    if ($email === '' || count($args) !== ($cmd === 'user:set-role' ? 3 : 2)) {
        lux_admin_usage();
    }
    if ($cmd === 'user:set-password') {
        if (empty($flags['temporary'])) {
            fwrite(STDERR, "Falta --temporary: la contraseña que pone un administrador siempre es temporal.\n");
            exit(2);
        }
        if (function_exists('posix_isatty') && posix_isatty(STDIN)) {
            fwrite(STDERR, 'Contraseña temporal (se leerá hasta el salto de línea): ');
        }
        $pw = rtrim((string) fgets(STDIN), "\r\n");
        $r = Lux\Admin::setTemporaryPassword($email, $pw, !empty($flags['verify']));
        fwrite(STDOUT, "Contraseña temporal puesta para {$r['email']}. Tendrá que cambiarla al entrar; se cerraron sus sesiones."
            . ($r['verified'] ? ' Correo verificado.' : '') . "\n");
    } elseif ($cmd === 'user:verify') {
        $r = Lux\Admin::verify($email);
        fwrite(STDOUT, "Correo verificado: {$r['email']}\n");
    } elseif ($cmd === 'user:set-role') {
        $r = Lux\Admin::setRole($email, (string) $args[2]);
        fwrite(STDOUT, "Rol de {$r['email']}: {$r['previous']} -> {$r['role']}\n");
    } else {
        lux_admin_usage();
    }
} catch (Lux\ApiError $e) {
    fwrite(STDERR, 'Error: ' . $e->getMessage() . "\n");
    exit(1);
} catch (Throwable $e) {
    fwrite(STDERR, 'Error: ' . $e->getMessage() . "\n");
    exit(1);
}
