# Despliegue de Lux en Hostinger (web + API)

Guía paso a paso para publicar Lux como plataforma multiusuario en un plan de **Hostinger** (Web Hosting Premium/Business o Cloud). Sirve la web estática y la API PHP desde el mismo dominio. Contrato y decisiones: [`PLAN_WEB_MULTIUSUARIO.md`](PLAN_WEB_MULTIUSUARIO.md). Para publicar en una subcarpeta detrás de Cloudflare (`yeisen.dev/lux`, sin SSH) salta a la sección 13.

Resumen de lo que acabarás teniendo:

```
/home/uXXXX/domains/tu-dominio.com/
├── lux-config/
│   └── config.local.php        ← claves (FUERA de public_html, nunca en git)
│   └── api.log                 ← registro de errores de la API
└── public_html/
    ├── .htaccess               ← HTTPS, cabeceras y caché de la web
    ├── index.html, _next/, …   ← web estática (apps/web/out)
    └── api/
        ├── index.php  install.php  migrate.php  admin.php  .htaccess
        ├── src/        (acceso web denegado)
        └── migrations/ (acceso web denegado)
```

> En Hostinger la ruta real la ves en el Administrador de archivos. En muchos planes es `/home/uXXXX/domains/tu-dominio.com/public_html`; la carpeta `lux-config` va **junto a** `public_html`, no dentro. La API la busca justo ahí (`api/../../lux-config/config.local.php`).

## 0. Antes de empezar

- Un dominio apuntando a tu plan de Hostinger con el **SSL gratuito** activo (paso 7).
- En tu ordenador: Node 22 y pnpm, para compilar. (O usa la acción de GitHub del paso 9 y no necesitas compilar en local.)
- Un nombre para la marca de los correos, p. ej. `no-reply@tu-dominio.com`.

## 1. Crear la base de datos MySQL

1. hPanel → **Sitios web** → tu dominio → **Administrar** → **Bases de datos** → **Gestión**.
2. En «Crear una nueva base de datos MySQL y un usuario de base de datos» rellena:
   - Nombre de la base de datos: p. ej. `lux` (Hostinger añade un prefijo: `u123456789_lux`).
   - Nombre de usuario: p. ej. `lux` (queda `u123456789_lux`).
   - Contraseña: genera una larga y guárdala en tu gestor de contraseñas.
3. **Crear**. Apunta los tres valores completos (con el prefijo). El **host** es `localhost` y el puerto `3306`.
4. La API usa tablas InnoDB en `utf8mb4`; no hay que configurar nada más. Las crea la migración (paso 6).

## 2. Crear el buzón de correo y averiguar su SMTP

Lux envía el correo de verificación y el de restablecer contraseña por el SMTP de tu propio buzón (sin servicios externos de pago).

1. hPanel → **Correos electrónicos** → **Cuentas de correo** → **Crear cuenta de correo**.
2. Crea `no-reply@tu-dominio.com` con una contraseña robusta.
3. Datos SMTP de Hostinger:

   | Dato | Valor |
   |---|---|
   | Servidor | `smtp.hostinger.com` |
   | Puerto + cifrado | **465 con SSL** (recomendado) o **587 con STARTTLS** |
   | Usuario | la dirección completa, `no-reply@tu-dominio.com` |
   | Contraseña | la del buzón |

   En la configuración de Lux: `smtp_port => 465, smtp_secure => 'ssl'`, o bien `smtp_port => 587, smtp_secure => 'tls'`.
4. En **DNS** comprueba que existen los registros **MX**, **SPF** y **DKIM** del dominio (hPanel los crea al añadir el correo). Sin ellos, Gmail/Outlook mandan los correos a spam.

## 3. Versión de PHP

La API necesita **PHP 8.1 o superior** (se recomienda **8.2 o superior**) con las extensiones **`pdo_mysql`**, **`openssl`** y **`mbstring`** (además de las habituales `json`, `ctype`). Lo normal en Hostinger es que ya estén activas.

**Comprobar la versión**

- hPanel → tu sitio → **Avanzado** → **Configuración de PHP** → pestaña **Versión de PHP**; allí se ve la versión activa.
- Por SSH: `php -v` y `php -m | grep -E "pdo_mysql|openssl|mbstring"`.
- Sin SSH: sube temporalmente `public_html/check.php` con `<?php phpinfo();`, ábrelo en el navegador, mira la versión y las extensiones y **borra el archivo inmediatamente** (muestra información sensible).

**Cambiar la versión**

1. hPanel → **Avanzado** → **Configuración de PHP** → **Versión de PHP**.
2. Elige 8.2 (o superior) y pulsa **Actualizar**.
3. En la pestaña **Extensiones de PHP**, marca `pdo_mysql`, `openssl` y `mbstring` si no lo estuvieran, y guarda.

El algoritmo de contraseñas es `argon2id` si tu PHP lo incluye y `bcrypt` (coste 12) si no; lo elige solo.

## 4. Crear la configuración (fuera de public_html)

1. En el **Administrador de archivos**, sube un nivel desde `public_html` y crea la carpeta **`lux-config`**.
2. Dentro crea `config.local.php` copiando el contenido de [`apps/api/config.example.php`](../apps/api/config.example.php) y rellénalo:

   ```php
   <?php
   return [
       'env' => 'production',
       'app_url' => 'https://tu-dominio.com',
       'allowed_origins' => ['https://tu-dominio.com'],   // añade https://www.tu-dominio.com si lo usas
       'setup_token' => 'una-cadena-aleatoria-de-32-o-mas-caracteres',
       'log_file' => '/home/uXXXX/domains/tu-dominio.com/lux-config/api.log',
       'db' => [
           'driver' => 'mysql', 'host' => 'localhost', 'port' => 3306,
           'name' => 'u123456789_lux', 'user' => 'u123456789_lux', 'pass' => '…',
       ],
       'mail' => [
           'driver' => 'smtp', 'from' => 'no-reply@tu-dominio.com', 'from_name' => 'Lux',
           'smtp_host' => 'smtp.hostinger.com', 'smtp_port' => 465, 'smtp_secure' => 'ssl',
           'smtp_user' => 'no-reply@tu-dominio.com', 'smtp_pass' => '…',
       ],
   ];
   ```
3. Permisos del archivo: `600` o `640` (clic derecho → Permisos).
4. `setup_token` solo hace falta para `install.php` (paso 6). Con la cadena vacía, `install.php` se niega a ejecutarse.

Alternativa: definir variables de entorno `LUX_*` (`LUX_DB_HOST`, `LUX_SMTP_PASS`, …) si tu plan lo permite; o `LUX_CONFIG=/ruta/al/fichero.php`. Orden de búsqueda: `LUX_CONFIG` → `../../lux-config/config.local.php` → `api/config.local.php` → variables de entorno.

## 5. Compilar y subir

### Opción A: a mano

En tu ordenador, en la raíz del repositorio:

```bash
pnpm install
pnpm --filter @bc/shared build
NEXT_PUBLIC_ACCOUNTS=required pnpm --filter @bc/web build   # genera apps/web/out/
pnpm --filter @bc/api bundle                                # genera dist-hostinger/api/ y dist-hostinger/.htaccess
cp -a apps/web/out/. dist-hostinger/                        # añade la web (no pisa .htaccess ni api/)
```

Sube **el contenido** de `dist-hostinger/` a `public_html/` con el Administrador de archivos (comprime en .zip, sube y extrae) o con un cliente FTP (FileZilla). Hostinger → **Archivos** → **Cuentas FTP** muestra servidor, usuario y contraseña.

### Opción B: acción manual de GitHub

Ver el paso 9.

Comprueba después que existen `public_html/.htaccess`, `public_html/api/index.php` y `public_html/api/src/.htaccess`.

## 6. Crear las tablas (migración)

La migración es idempotente: puedes ejecutarla cuantas veces quieras.

**Por navegador (sin SSH)**

1. Abre `https://tu-dominio.com/api/install.php?token=EL_SETUP_TOKEN`.
2. Debe responder `{"ok": true, "driver": "mysql", "applied": ["001_init"], …}`.
3. **Bórralo** (`public_html/api/install.php`) o vacía `setup_token` en la configuración. En una actualización posterior vuelve a subir el archivo (lo hace el despliegue) y repite este paso solo si hay migraciones nuevas.

**Por SSH** (planes con acceso SSH)

```bash
cd ~/domains/tu-dominio.com/public_html/api
php migrate.php
```

(`migrate.php` solo funciona desde la línea de comandos; por web da 404.)

## 7. SSL y HTTPS

1. hPanel → **Seguridad** → **SSL** → instala el certificado gratuito para el dominio (y `www` si lo usas).
2. Activa **Forzar HTTPS**. El `.htaccess` incluido también redirige a HTTPS y envía HSTS.
3. La cookie de sesión lleva `Secure` automáticamente en cuanto no es `localhost`; sin HTTPS no se enviaría.

## 8. Comprobar que funciona

1. `https://tu-dominio.com/api/health` → `{"ok":true,"db":true}`.
   - `503` con `db:false`: faltan las tablas (paso 6) o las credenciales de la base de datos son incorrectas. Mira `lux-config/api.log`.
2. Abre `https://tu-dominio.com/`: debe llevarte a **Entrar**. Crea una cuenta, comprueba que llega el correo de verificación y pulsa el enlace.
3. En otro navegador o dispositivo, entra con la misma cuenta, guarda una favorita y comprueba que aparece en el primero.
4. Prueba «¿Olvidaste tu contraseña?» y que el enlace funciona.

## 9. Despliegue con GitHub Actions (opcional)

El flujo [`deploy-hostinger.yml`](../.github/workflows/deploy-hostinger.yml) compila la web con `NEXT_PUBLIC_ACCOUNTS=required`, prepara la API y lo sube por FTPS con [SamKirkland/FTP-Deploy-Action](https://github.com/SamKirkland/FTP-Deploy-Action). **Solo se ejecuta a mano.**

1. En el repositorio: **Settings → Secrets and variables → Actions → New repository secret**:

   | Secreto | Valor |
   |---|---|
   | `FTP_SERVER` | servidor FTP (hPanel → Archivos → Cuentas FTP) |
   | `FTP_USERNAME` | usuario FTP |
   | `FTP_PASSWORD` | contraseña FTP |
   | `FTP_DIR` | carpeta remota, p. ej. `/public_html/` (con barra final; si tu cuenta FTP arranca en la raíz del usuario, `/domains/tu-dominio.com/public_html/`) |

2. **Actions → Desplegar en Hostinger → Run workflow**, escribe `DESPLEGAR` para confirmar. Marca «Simulacro» la primera vez para ver qué se subiría.
3. El flujo **no** toca `lux-config/` (está fuera de la carpeta que sube) ni ejecuta migraciones: si la versión trae una migración nueva, abre `install.php` (con `setup_token` puesto) o ejecuta `php migrate.php` por SSH.
4. La acción guarda un archivo de estado `.ftp-deploy-sync-state.json` en la carpeta remota para subir solo lo que cambió. El `.htaccess` impide servir cualquier archivo que empiece por punto.

## 10. Actualizar

1. Actualiza el código (`git pull`), compila y sube igual que en el paso 5 (o lanza la acción).
2. Si hay migraciones nuevas, ejecútalas (paso 6).
3. Los usuarios con la app abierta recibirán la nueva versión por el service worker al recargar.
4. No hace falta tocar `lux-config/config.local.php` salvo que `config.example.php` añada opciones nuevas.

## 11. Copias de seguridad

Lo único que no se recrea desde git son la **base de datos** y `lux-config/`.

- **Copias automáticas de Hostinger**: hPanel → **Archivos** → **Copias de seguridad** (semanales o diarias según el plan). Permiten restaurar archivos y base de datos.
- **Exportación manual de la base de datos**: hPanel → **Bases de datos** → **phpMyAdmin** → tu base → **Exportar** → método rápido, formato SQL. Guárdalo fuera del hosting y cifrado si puedes.
- **Por SSH, con cron** (hPanel → Avanzado → Cron Jobs), un volcado diario:

  ```bash
  mysqldump --single-transaction -u u123456789_lux -p'CLAVE' u123456789_lux | gzip > ~/backups/lux-$(date +\%F).sql.gz
  ```

  Y conserva solo las últimas semanas (`find ~/backups -mtime +30 -delete`).
- Guarda una copia de `lux-config/config.local.php` en tu gestor de contraseñas (sin ella la API no arranca).
- Restaurar: phpMyAdmin → **Importar**, o `mysql -u … -p … < copia.sql`. Después, `GET /api/health`.

Cada usuario ya tiene además su copia local de los datos (la app funciona sin conexión) y puede exportarla desde Ajustes.

## 12. Problemas frecuentes

| Síntoma | Causa probable y solución |
|---|---|
| `/api/health` da 500 o página en blanco | Mira `lux-config/api.log`. Suele ser PHP < 8.1, falta de `pdo_mysql` o un error de sintaxis en `config.local.php`. |
| `/api/health` da `db:false` (503) | Credenciales de la base de datos mal (recuerda el **prefijo** `u123…_`) o falta ejecutar la migración (paso 6). |
| `/api/...` da 404 de Hostinger | No llegó `api/.htaccess` (los archivos que empiezan por punto se omiten a veces al subir/descomprimir; activa «mostrar archivos ocultos») o `mod_rewrite` no está activo. |
| `403 csrf` al entrar | `app_url`/`allowed_origins` no coinciden con la dirección exacta del navegador (¿`www.` o no? ¿`https`?). Añade ambos y recarga. |
| Entras pero al recargar vuelves a Entrar | La cookie `Secure` no se guarda por falta de HTTPS (paso 7), o el navegador bloquea cookies del sitio. |
| `429` muy pronto, sobre todo con mucha gente | Detrás de un proxy/CDN todas las peticiones parecen venir de la misma IP. Define `'ip_header' => 'HTTP_CF_CONNECTING_IP'` y `'trusted_proxies' => ['cloudflare']` (o los rangos CIDR de tu proxy con `HTTP_X_FORWARDED_FOR`). Sin `trusted_proxies` la cabecera se ignora. Tras actualizar, ejecuta `install.php`: la migración 002 ajusta las columnas. |
| No llegan los correos | Revisa spam; comprueba usuario y contraseña SMTP; puerto/cifrado (`465`+`ssl` o `587`+`tls`); registros SPF/DKIM; y `api.log` (un fallo SMTP no rompe el registro, solo queda registrado). `from` debe ser una dirección de tu dominio. |
| `install.php` responde `setup_disabled` | Falta `setup_token` (mínimo 16 caracteres) en la configuración. |
| `install.php` responde 403 `forbidden` | El `token` de la URL no coincide con `setup_token`. |
| Error 413 al sincronizar | La petición supera 2 MB o 1000 cambios, o un registro supera 256 KB; la web los trocea, pero revisa `post_max_size`/`upload_max_filesize` (≥ 8M) en Configuración de PHP. |
| Cuota excedida | Cada usuario tiene 50 MB de sincronización por defecto (`quota_bytes`). |
| Tras un despliegue la web parece vieja | Recarga forzada; el service worker se actualiza al siguiente arranque. Comprueba que se subió `sw.js`. |
| Pantalla en blanco con CSP bloqueada | La CSP del `.htaccess` raíz es estricta; si añades un catálogo en otro dominio, amplía `connect-src`/`img-src`/`media-src`. |
| Error al desplegar por FTP | Prueba `protocol: ftp` si tu plan no admite FTPS explícito, y comprueba que `FTP_DIR` termina en `/`. |

## 13. yeisen.dev/lux (subcarpeta, Cloudflare, sin SSH)

Caso real de producción: Lux vive en **https://yeisen.dev/lux** dentro de un dominio que ya tiene otro sitio, en un plan **Hostinger Single** (sin SSH, solo FTP con TLS) y con el dominio **detrás de Cloudflare**. Los pasos 1 a 4 (base de datos, buzón SMTP, PHP) valen igual; lo que cambia es lo siguiente.

### Estructura en el servidor

La raíz FTP es el home del usuario (`u989580920`):

```
domains/yeisen.dev/
├── lux-config/
│   └── config.local.php        ← secretos, FUERA de la web; existe ya y los despliegues NO lo tocan
└── public_html/
    └── lux/                    ← web estática (apps/web/out) + .htaccess propio
        ├── index.html, _next/, sw.js, …
        └── api/                ← API PHP (index.php, install.php, migrate.php, src/, migrations/)
```

La API busca la configuración en `api/../../../lux-config/config.local.php` (es decir, `domains/yeisen.dev/lux-config/`). La web se compila con `NEXT_PUBLIC_BASE_PATH=/lux` (todas las rutas, el service worker y el manifest cuelgan de `/lux`) y `NEXT_PUBLIC_ACCOUNTS=required`; la API se empaqueta con `LUX_BASE_PATH=/lux`, que deja todo en `dist-hostinger/lux/`.

### `config.local.php` para la subcarpeta

```php
<?php
return [
    'env' => 'production',
    'app_url' => 'https://yeisen.dev/lux',
    'allowed_origins' => ['https://yeisen.dev'],      // el origen (sin ruta) que envía el navegador
    'cookie_path' => '/lux/',                          // la cookie de sesión solo viaja a /lux/*
    'ip_header' => 'HTTP_CF_CONNECTING_IP',            // IP real del visitante (Cloudflare)
    'trusted_proxies' => ['cloudflare'],               // solo se lee ip_header si la conexión viene de Cloudflare
    'setup_token' => '',                               // vacío salvo mientras ejecutas install.php (ver abajo)
    // db, mail, log_file… como en el paso 4
];
```

- `ip_header` + `trusted_proxies`: sin ellos, todas las peticiones parecen venir de las IP de Cloudflare y el límite de intentos (429) afectaría a todo el mundo a la vez. Con `'cloudflare'` la API solo cree en `CF-Connecting-IP` si la conexión llega desde los rangos publicados de Cloudflare; así nadie puede falsear su IP saltándose el proxy.
- `cookie_path => '/lux/'` evita que la cookie de sesión se envíe al resto de `yeisen.dev`.
- `app_url` y `allowed_origins` deben coincidir exactamente con lo que ve el navegador (esquema, `www.` o no). Un desajuste da `403 csrf`.

### Migraciones sin SSH (`install.php`)

Sin SSH no se puede ejecutar `php migrate.php`. Se usa `install.php`, que el despliegue sube con la API:

1. En `lux-config/config.local.php` pon `'setup_token' => '<cadena aleatoria de 32+ caracteres>'` (por el Administrador de archivos de hPanel).
2. Abre `https://yeisen.dev/lux/api/install.php?token=<ese token>`. Debe responder `{"ok": true, …, "applied": [...]}`.
3. **Vacía otra vez `setup_token`** (déjalo en `''`). Con el token vacío `install.php` se niega a ejecutarse (`setup_disabled`), así que queda inerte aunque el archivo siga ahí.

Solo hace falta cuando una versión trae migraciones nuevas; la migración es idempotente.

### Contraseña temporal para una cuenta (sin SSH)

Si alguien no puede entrar (o hay que darle una cuenta ya creada), el administrador le pone una **contraseña temporal**: la persona entra con ella y la app le muestra la pantalla obligatoria «Cambia tu contraseña»; hasta cambiarla, la API solo deja `/auth/me`, `/auth/logout`, `/auth/logout-all` y `/auth/change-password` (el resto responde `403 password_change_required`). Poner la temporal cierra todas sus sesiones y anula los enlaces de restablecimiento pendientes.

Con SSH: `printf '%s' 'Temporal-segura-7' | php api/admin.php user:set-password ana@example.com --temporary --verify` (la contraseña se lee de STDIN, nunca como argumento; `user:verify <correo>` solo verifica el correo). `admin.php` solo funciona por línea de órdenes: por web da 404 y el `.htaccess` lo bloquea.

Sin SSH (yeisen.dev), con el mismo `setup_token` de `install.php`:

1. Pon un `setup_token` aleatorio (32+ caracteres) en `lux-config/config.local.php`.
2. Desde tu ordenador (el token **solo** en la cabecera; la contraseña la apuntas tú y se la das a la persona por un canal privado):

   ```bash
   curl -sS -X POST https://yeisen.dev/lux/api/install.php \
     -H "X-Setup-Token: $TOKEN" -H 'Content-Type: application/json' \
     --data '{"action":"set-temporary-password","email":"ana@example.com","password":"Temporal-segura-7","verify":true}'
   ```

   Respuesta: `{"ok":true,"user":{"email":…,"verified":true,"mustChangePassword":true}}`. Errores: `404 user_not_found`, `422 validation_error` (contraseña débil), `403` (token incorrecto; los intentos fallidos se limitan por IP, `429`). También existe `{"action":"verify-user","email":…}`.
3. **Vacía `setup_token` justo después** (`''`). Mientras tenga valor, quien lo conozca puede cambiar la contraseña de cualquier cuenta: es una llave maestra. Con el token vacío, `install.php` responde `setup_disabled` a todo.

### App de Android (APK) contra esta API

El APK sirve la web desde `https://localhost` (Capacitor), así que la cookie de `yeisen.dev` no le sirve. Al entrar o registrarse con la cabecera `X-Lux-Client: android` (desde `https://localhost`, `capacitor://localhost` o sin `Origin`), la API devuelve además `token` y no pone cookie; la app lo guarda en su almacenamiento privado y lo manda como `Authorization: Bearer`. Es la misma tabla de sesiones, con las mismas caducidades; cerrar sesión (o «en todos los dispositivos») lo invalida. Las peticiones con Bearer no dependen de cookies, así que no exigen `Origin` de `allowed_origins` (sí `X-Lux`), y el CORS para los orígenes nativos va sin `Allow-Credentials`.

- No hace falta tocar `config.local.php`: `native_origins` vale `['https://localhost', 'capacitor://localhost']` por defecto (`false` para desactivarlo).
- El `.htaccess` de la API ya pasa `Authorization` a PHP (`E=HTTP_AUTHORIZATION`), y Cloudflare la reenvía tal cual.
- La API base del APK se fija al compilar con `NEXT_PUBLIC_NATIVE_API_BASE` (por defecto `https://yeisen.dev/lux/api`).

### SSL en Hostinger + Cloudflare en Full (strict)

1. En hPanel → **Seguridad → SSL**, instala el certificado del dominio (Let's Encrypt gratuito) en el origen.
2. En Cloudflare → **SSL/TLS → Resumen**, modo **Full (strict)**: Cloudflare cifra hasta el origen *y* valida su certificado. «Flexible» provocaría bucles de redirección (el `.htaccess` fuerza HTTPS) y dejaría el tramo Cloudflare-origen en claro; «Full» sin strict no valida el certificado.
3. El `.htaccess` ya acepta `X-Forwarded-Proto: https` para no redirigir en bucle detrás del proxy.

### Por qué el `.htaccess` de `/lux` quita la CSP heredada

El sitio principal (`public_html/.htaccess`) puede enviar su propia `Content-Security-Policy`, `X-Frame-Options` y HSTS con `includeSubDomains`. Apache las **hereda** en las subcarpetas y, si Lux añadiera la suya, el navegador aplicaría *ambas* y se quedaría con la intersección: una CSP ajena y más estricta rompería los scripts en línea y el WASM de Lux (pantalla en blanco). Por eso, con `LUX_BASE_PATH` definido, `bundle.mjs` genera un `.htaccess` que primero hace `Header unset` de esas cabeceras y luego pone las de Lux, y que emite HSTS **sin** `includeSubDomains` (esa decisión pertenece al sitio principal). Además, `ErrorDocument 404` apunta a `/lux/404.html`.

### Desplegar con `scripts/deploy-hostinger.sh`

Sube por FTPS con `curl` en **una sola conexión** (archivo `-K` con pares `upload-file`/`url` y `--ftp-create-dirs`). El certificado del FTP es `*.hstgr.io`, así que el script conecta a `ftp://ftp.hstgr.io/` fijando la IP con `--resolve`.

```bash
# la contraseña va en ~/.lux-secretos (chmod 600), una línea:  FTP_PASS=…
scripts/deploy-hostinger.sh --dry-run     # compila y empaqueta, muestra el resumen y NO sube nada
scripts/deploy-hostinger.sh               # compila, sube y consulta /lux/api/health
scripts/deploy-hostinger.sh --only-api    # solo lux/api/ (no compila la web)
scripts/deploy-hostinger.sh --only-web    # solo la web y el .htaccess
```

Variables opcionales: `LUX_FTP_HOST` (`5.183.10.142`), `LUX_FTP_USER` (`u989580920`), `LUX_REMOTE_DIR` (`domains/yeisen.dev/public_html/lux`), `LUX_FTP_NAME` (`ftp.hstgr.io`), `LUX_PUBLIC_URL` (`https://yeisen.dev/lux`).

- La contraseña se lee de `FTP_PASS` en `~/.lux-secretos` (formato `CLAVE=valor`), se escribe en un `.netrc` temporal con permisos 600 y se borra al salir (`trap`). No se imprime nunca.
- **Orden de subida**: primero todo lo demás y al final los `index.html` y, el último, `sw.js`, para no servir HTML que apunte a JS que aún no está en el servidor.
- **No borra nada remoto.** Los `_next/static/` con hash de versiones antiguas se quedan: son inofensivos (nada los referencia y pesan poco). Si algún día hace falta limpiar, hazlo a mano desde hPanel.
- No toca `lux-config/` ni sube nunca un `config.local.php` (el script aborta si lo encuentra en el paquete).
- Tras subir, si hay migraciones nuevas, ejecuta `install.php` como se explica arriba. Al final el script muestra la respuesta de `https://yeisen.dev/lux/api/health` (`{"ok":true,"db":true}`).
- Cloudflare puede cachear `index.html`/`sw.js` según tus reglas; si tras desplegar ves la versión vieja, purga la caché de esas rutas.

La acción de GitHub ([`deploy-hostinger.yml`](../.github/workflows/deploy-hostinger.yml)) también admite la subcarpeta: tiene un input `base_path` (por defecto `/lux`; vacío = raíz del dominio). El secreto `FTP_DIR` sigue siendo la carpeta de `public_html` (p. ej. `/domains/yeisen.dev/public_html/`) y la acción sube a `FTP_DIR + base_path`.

## Referencia rápida de configuración

Claves de `config.local.php` (ver `apps/api/config.example.php`): `env`, `app_url`, `allowed_origins`, `native_origins`, `setup_token`, `log_file`, `quota_bytes`, `cookie_secure`, `ip_header`, `trusted_proxies`, `cookie_path`, `db.*`, `mail.*`, y opcionalmente `password.*`, `session.*`, `tokens.*`, `rate_limits.*`, `limits.*`.

Desarrollo local: `pnpm --filter @bc/api dev` arranca la API en `http://localhost:8787` con SQLite en `apps/api/var/dev.sqlite` y los correos como archivos en `apps/api/var/mail/`. Pruebas: `pnpm --filter @bc/api test` (necesita PHP 8.1+ con `pdo_sqlite`; la prueba de MariaDB se salta sin Docker).

## Despliegue automático desde GitHub

`.github/workflows/deploy-web.yml` publica https://yeisen.dev/lux cada vez que **CI termina en verde** tras un push a `main`
(nunca se publica un commit que no pasa las pruebas). También se puede lanzar a mano: Actions → «Desplegar web» → Run workflow.

- Usa el mismo empaquetado que `scripts/deploy-hostinger.sh` (`--dry-run` = preparar sin subir) y sube **solo los archivos que
  cambiaron** con FTPS y el certificado de Hostinger verificado (`security: strict`; el nombre `lux-deploy.hstgr.io` se resuelve a la
  IP del servidor en el runner).
- Al terminar comprueba que la web responde, que `/api/health` da `ok` y que `api/src`, `api/migrations`, `migrate.php` y el índice
  de cambios siguen bloqueados.
- No toca `domains/yeisen.dev/lux-config/` ni el resto de `public_html`.
- **Secretos** (Settings → Secrets and variables → Actions): `LUX_FTP_USER` y `LUX_FTP_PASSWORD`. Sin ellos el workflow no despliega
  (deja un aviso). Variables opcionales: `LUX_FTP_IP`, `LUX_REMOTE_DIR`, `LUX_PUBLIC_URL`.
- Las **migraciones** de base de datos no se aplican solas: si un cambio trae una migración nueva, actívala con el `setup_token`
  temporal como en «Migraciones» y vacíalo justo después.
