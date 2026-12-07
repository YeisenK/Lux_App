# Despliegue de Lux en Hostinger (web + API)

Guía paso a paso para publicar Lux como plataforma multiusuario en un plan de **Hostinger** (Web Hosting Premium/Business o Cloud). Sirve la web estática y la API PHP desde el mismo dominio. Contrato y decisiones: [`PLAN_WEB_MULTIUSUARIO.md`](PLAN_WEB_MULTIUSUARIO.md).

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
        ├── index.php  install.php  migrate.php  .htaccess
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
| `429` muy pronto, sobre todo con mucha gente | Detrás de un proxy/CDN todas las peticiones parecen venir de la misma IP. Si confías en el proxy, define `'ip_header' => 'HTTP_X_FORWARDED_FOR'` (o `HTTP_CF_CONNECTING_IP` con Cloudflare). |
| No llegan los correos | Revisa spam; comprueba usuario y contraseña SMTP; puerto/cifrado (`465`+`ssl` o `587`+`tls`); registros SPF/DKIM; y `api.log` (un fallo SMTP no rompe el registro, solo queda registrado). `from` debe ser una dirección de tu dominio. |
| `install.php` responde `setup_disabled` | Falta `setup_token` (mínimo 16 caracteres) en la configuración. |
| `install.php` responde 403 `forbidden` | El `token` de la URL no coincide con `setup_token`. |
| Error 413 al sincronizar | La petición supera 2 MB o 1000 cambios, o un registro supera 256 KB; la web los trocea, pero revisa `post_max_size`/`upload_max_filesize` (≥ 8M) en Configuración de PHP. |
| Cuota excedida | Cada usuario tiene 50 MB de sincronización por defecto (`quota_bytes`). |
| Tras un despliegue la web parece vieja | Recarga forzada; el service worker se actualiza al siguiente arranque. Comprueba que se subió `sw.js`. |
| Pantalla en blanco con CSP bloqueada | La CSP del `.htaccess` raíz es estricta; si añades un catálogo en otro dominio, amplía `connect-src`/`img-src`/`media-src`. |
| Error al desplegar por FTP | Prueba `protocol: ftp` si tu plan no admite FTPS explícito, y comprueba que `FTP_DIR` termina en `/`. |

## Referencia rápida de configuración

Claves de `config.local.php` (ver `apps/api/config.example.php`): `env`, `app_url`, `allowed_origins`, `setup_token`, `log_file`, `quota_bytes`, `cookie_secure`, `ip_header`, `db.*`, `mail.*`, y opcionalmente `password.*`, `session.*`, `tokens.*`, `rate_limits.*`, `limits.*`.

Desarrollo local: `pnpm --filter @bc/api dev` arranca la API en `http://localhost:8787` con SQLite en `apps/api/var/dev.sqlite` y los correos como archivos en `apps/api/var/mail/`. Pruebas: `pnpm --filter @bc/api test` (necesita PHP 8.1+ con `pdo_sqlite`; la prueba de MariaDB se salta sin Docker).
