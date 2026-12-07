<?php
declare(strict_types=1);

// Router para el servidor embebido de PHP (solo desarrollo y pruebas):
//   php -S localhost:8787 router-dev.php
// Sirve `/api/*` con el mismo front controller que en producción.

$path = (string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);

if ($path === '/api/install.php') {
    require __DIR__ . '/public/install.php';
    return true;
}
if ($path === '/api' || str_starts_with($path, '/api/')) {
    require __DIR__ . '/public/index.php';
    return true;
}

http_response_code(404);
header('Content-Type: application/json; charset=utf-8');
echo json_encode(['error' => 'not_found', 'message' => 'Ruta no encontrada. Este servidor solo sirve /api/*.']);
return true;
