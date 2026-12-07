<?php
// Configuración de desarrollo (sin secretos): SQLite local y correos en archivos.
// La usa `pnpm --filter @bc/api dev`. Los datos quedan en apps/api/var/ (ignorado por git).
return [
    'env' => 'development',
    'app_url' => 'http://localhost:3000',
    'allowed_origins' => [
        'http://localhost:3000', 'http://127.0.0.1:3000',
        'http://localhost:8787', 'http://127.0.0.1:8787',
    ],
    'setup_token' => 'desarrollo-token-instalacion',
    'log_file' => __DIR__ . '/var/api.log',
    'db' => ['driver' => 'sqlite', 'path' => __DIR__ . '/var/dev.sqlite'],
    'mail' => ['driver' => 'file', 'from' => 'no-reply@lux.local', 'from_name' => 'Lux', 'dir' => __DIR__ . '/var/mail'],
];
