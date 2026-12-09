<?php
// Plantilla de configuración de la API de Lux.
//
// Cópiala como `config.local.php` y rellénala. Se busca, por este orden:
//   1. variable de entorno LUX_CONFIG (ruta a un fichero como este);
//   2. ../../lux-config/config.local.php respecto a la carpeta api/ (fuera de public_html en Hostinger);
//   3. api/config.local.php (solo desarrollo; está en .gitignore);
//   4. variables de entorno LUX_* (LUX_DB_HOST, LUX_SMTP_PASS, ...), si no hay ningún fichero.
//
// NUNCA subas este fichero relleno a git.

return [
    'env' => 'production',                       // 'development' muestra el detalle de los errores 500
    'app_url' => 'https://tu-dominio.com',       // se usa en los enlaces de los correos
    'allowed_origins' => ['https://tu-dominio.com'], // protección CSRF y CORS (app_url ya se incluye)
    'setup_token' => '',                         // mínimo 16 caracteres; actívalo solo para install.php
    'log_file' => '/home/USUARIO/lux-config/api.log', // fuera de public_html
    'quota_bytes' => 50 * 1024 * 1024,           // cuota de sincronización por usuario

    'db' => [
        'driver' => 'mysql',                     // 'mysql' (producción) o 'sqlite' (desarrollo)
        'host' => 'localhost',
        'port' => 3306,
        'name' => 'u123456789_lux',
        'user' => 'u123456789_lux',
        'pass' => 'CAMBIA-ESTO',
        // 'path' => __DIR__ . '/var/dev.sqlite', // solo con driver sqlite
    ],

    'mail' => [
        'driver' => 'smtp',                      // 'smtp' o 'file' (escribe los correos en 'dir', para desarrollo)
        'from' => 'no-reply@tu-dominio.com',
        'from_name' => 'Lux',
        'smtp_host' => 'smtp.hostinger.com',
        'smtp_port' => 465,                      // 465 con 'ssl'; 587 con 'tls' (STARTTLS)
        'smtp_secure' => 'ssl',                  // 'ssl' | 'tls' | 'none'
        'smtp_user' => 'no-reply@tu-dominio.com',
        'smtp_pass' => 'CAMBIA-ESTO',
        // 'dir' => __DIR__ . '/var/mail',
    ],

    // Sección de educadores: directorio con index.json e items/<id>.md, FUERA de public_html y del repositorio.
    // Por defecto se usa el contenido de PRUEBA del repositorio (apps/api/educator-content.example).
    // 'educator_content_dir' => '/home/USUARIO/domains/tu-dominio.com/lux-educadores',
    // 'admin_notify_email' => 'tu@correo.com',  // aviso extra de solicitudes (además de los administradores)

    // Opcionales (valores por defecto entre paréntesis):
    // 'cookie_secure' => null,                  // null = Secure salvo en localhost (y conexión por loopback)
    // 'ip_header' => 'HTTP_CF_CONNECTING_IP',   // IP real tras un proxy; solo se lee si la conexión viene
    // 'trusted_proxies' => ['cloudflare'],      //   de estos rangos CIDR ('cloudflare' = sus rangos publicados).
    //                                           //   Vacío = no se confía en ninguna cabecera; ['*'] = en todas.
    //                                           //   Con X-Forwarded-For se toma la IP más a la derecha que no sea proxy.
    // 'native_origins' => ['https://localhost', 'capacitor://localhost'], // app Android (Bearer, CORS sin credenciales); false = ninguno
    // 'password' => ['algo' => 'auto', 'bcrypt_cost' => 12],
    // 'session' => ['ttl_remember' => 2592000, 'ttl_session' => 86400, 'absolute_max' => 15552000],
    // 'rate_limits' => ['login_ip' => [30, 900], 'login_email' => [8, 900]], // [intentos, segundos]
];
