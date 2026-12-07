<?php
declare(strict_types=1);

// Aplica las migraciones desde la línea de comandos.
//   php migrate.php [--config=ruta/config.php]

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
foreach (array_slice($argv, 1) as $a) {
    if (str_starts_with($a, '--config=')) {
        putenv('LUX_CONFIG=' . substr($a, 9));
    }
}
$root = __DIR__;
require_once $root . '/src/App.php';
try {
    Lux\App::boot($root);
    $applied = Lux\Migrator::run($root . '/migrations');
    fwrite(STDOUT, ($applied ? 'Migraciones aplicadas: ' . implode(', ', $applied) : 'La base de datos ya está al día.') . ' [' . Lux\Db::driver() . "]\n");
} catch (Throwable $e) {
    fwrite(STDERR, 'Error al migrar: ' . $e->getMessage() . "\n");
    exit(1);
}
