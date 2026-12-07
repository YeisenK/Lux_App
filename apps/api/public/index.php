<?php
declare(strict_types=1);

// Front controller de la API de Lux.
// Desarrollo: public/ está dentro de apps/api. Hostinger: api/ contiene a la vez index.php y src/.
$root = is_dir(__DIR__ . '/src') ? __DIR__ : dirname(__DIR__);
require_once $root . '/src/App.php';

Lux\App::boot($root);
Lux\App::run();
