# Plan: Lux como plataforma web multiusuario (Hostinger)

## 1. Punto de partida (análisis)

- **Stack.**
  - Monorepo pnpm.
  - `apps/web`: Next.js 15 con `output: 'export'` (HTML estático, sin servidor), React 19, Tailwind y Dexie (IndexedDB, base `v4`, sin versiones nuevas).
  - `apps/mobile`: Capacitor Android.
  - `packages/shared` y `tools/ingest`.
- **Contenido** (Biblias, oraciones, santos, arte y audio): paquetes públicos que se descargan o vienen incluidos. Son iguales para todo el mundo y **no** forman parte de la cuenta.
- **Datos personales** (lo que debe pasar a ser «de cada usuario»):
  - Tablas Dexie: `bookmarks`, `history`, `readingPosition`, `settings`, `repositories`, `dailyFavorites`, `dailyHistory`, `routines`, `routineLog`, `prayerFavorites`, `novenaProgress`, `rosarySessions`, `prayerHistory`, `importedBooks`, `annotations`, `userCollections`, `diaryEntries` y `luxFavorites`.
  - Claves de `localStorage`: `bc.settings`, `bc.lastRead`, `bc.hours.*`, `bc.adoracion.prefs.v1`, `bc.examen.nota.v1`, `lux.reader.prefs`, `lux.quoteOptions` y `bc.routines.seeded`.
  - `lib/backup.ts` ya sabe exportar e importar exactamente este conjunto: es el inventario de referencia.
- **Archivos de libros importados** (`bookFiles`, blobs de EPUB y PDF): pueden pesar decenas de MB. En esta fase **no** se suben al servidor: se sincronizan los metadatos, las notas y los subrayados, y el archivo se queda en el dispositivo donde se importó. La interfaz lo dice.

## 2. Decisión de arquitectura

**Local primero con sincronización**, no «todo en el servidor».

- Se conserva Dexie como almacén de la app, así que todas las funciones siguen igual y funcionan sin conexión, como ahora.
- Un motor de sincronización sube y baja los cambios de los datos personales a un backend central, asociado a la cuenta.
- Cualquier dispositivo con la misma cuenta ve lo mismo. Sin conexión se sigue rezando y leyendo, y se sincroniza al volver.

**Backend: PHP 8 + MySQL/MariaDB, sin framework ni dependencias de Composer.**

- **Funciona en todos los planes de Hostinger.**
  - *Web Hosting* (Premium o Business) y *Cloud* incluyen PHP 8.x, MySQL/MariaDB, SSL gratuito, cuentas de correo con SMTP y `.htaccess` (Apache/LiteSpeed).
  - Node.js solo está en algunos planes (Business y Cloud con «Node.js apps») y en VPS. Elegir Node obligaría a cambiar de plan si el tuyo no lo tiene.
- **Mismo dominio, sin CORS:** la web estática (`out/`) y la API (`/api/`) se sirven desde el mismo `public_html`. Las cookies son de primera parte (`SameSite=Lax`).
- **Sin servicios externos de pago:**
  - el correo sale por el SMTP de tu buzón de Hostinger;
  - la base de datos es la MySQL incluida en el plan.
- **Desarrollo local sin instalar nada más:** la API funciona con **SQLite** (PDO) en local y en las pruebas, y con **MySQL** en producción. Es la misma capa de acceso y solo cambia el DSN.
- **La app estática no cambia de tecnología:** Next sigue exportando HTML. Las pantallas nuevas (entrar, registro, cuenta…) son páginas cliente como las demás.

Si en el futuro tienes un VPS, esta misma API PHP funciona allí sin cambios, con Apache o con nginx + php-fpm.

## 3. Contrato de la API (`/api/`)

Todas las peticiones y respuestas son JSON. Los errores tienen la forma `{ "error": "codigo", "message": "texto en español" }` con su código HTTP. Las peticiones con efectos deben llevar la cabecera `X-Lux: 1` y un `Origin` permitido; es la protección CSRF, junto con `SameSite=Lax`.

| Método y ruta | Cuerpo | Respuesta |
|---|---|---|
| `POST /api/auth/register` | `{ email, password, name? }` | `201 { user }`, inicia sesión y envía un correo de verificación |
| `POST /api/auth/login` | `{ email, password, remember? }` | `200 { user }` y pone la cookie de sesión. Si falla, `401 invalid_credentials`. Si hay demasiados intentos, `429` |
| `POST /api/auth/logout` | | `204` |
| `POST /api/auth/logout-all` | | `204`: cierra todas las sesiones del usuario |
| `GET /api/auth/me` | | `200 { user }` o `401` |
| `POST /api/auth/verify` | `{ token }` | `200 { user }` |
| `POST /api/auth/resend-verification` | | `204` (limitado por tiempo) |
| `POST /api/auth/forgot` | `{ email }` | `204` siempre, para no revelar si el correo existe |
| `POST /api/auth/reset` | `{ token, password }` | `204`: cambia la contraseña y cierra todas las sesiones |
| `POST /api/account/password` | `{ current, password }` | `204`: cierra las demás sesiones |
| `POST /api/auth/change-password` | `{ current, password }` | Igual que la anterior (y la única permitida con el cambio obligatorio pendiente). La nueva debe ser distinta (`422`) |
| `GET /api/account/sessions` | | `{ sessions: [{ id, label, createdAt, lastSeenAt, current }] }` |
| `DELETE /api/account` | `{ password }` | `204`: borra la cuenta y todos sus datos |
| `GET /api/sync?since=<rev>` | | `{ records: [{ table, key, data, updatedAt, deleted, rev }], rev, more }`, hasta 500 por página |
| `POST /api/sync` | `{ changes: [{ table, key, data, updatedAt, deleted }] }` | `{ rev, applied, rejected: [{ table, key, reason }] }` |
| `GET /api/health` | | `{ ok: true, db: true }` |

`user` tiene la forma `{ id, email, name, verified, createdAt, role }` (`role`: `user` | `educator` | `admin`; siempre `user` si la migración 004 no está aplicada) y, solo si hay que cambiar la contraseña, `mustChangePassword: true`.

**Roles, educadores y administración (migración 004).** Detalle y decisiones en `PLAN_EDUCADORES.md`. Todas exigen sesión (`401`) y rol suficiente (`403 forbidden`); sin la migración 004 responden `503 migration_pending` (el resto de la API no cambia). Con el cambio de contraseña obligatorio pendiente, `403 password_change_required` como siempre.

| Método y ruta | Rol | Cuerpo / respuesta |
|---|---|---|
| `GET /api/educator/request` | verificado | `{ request: { status, institution, level, reason, note, createdAt } \| null }` (la última) |
| `POST /api/educator/request` | verificado, rol `user` | `{ institution (190), level (60), reason (2000) }` → `201 { request }`; `409 request_pending` / `already_educator`; `403 email_not_verified`; 3 al día; avisa por correo a los administradores |
| `GET /api/educator/catalog` | educator, admin | `{ items: [{ id, kind: topic\|source\|slides, title, summary, tags, status: draft\|review, updatedAt }] }` |
| `GET /api/educator/item?id=` | educator, admin | `{ item: { …, body, sources: [{ label, url }] } }`; `id` con formato `[a-z0-9][a-z0-9_-]{0,63}` (`422`) y presente en `index.json` (`404`) |
| `GET /api/admin/stats` | admin | `{ users, verified, educators, admins, pendingRequests, active30d, signupsByWeek: [{ week: '2026-W49', count }] }` (12 semanas) |
| `GET /api/admin/users?q=&role=&verified=&page=` | admin | `{ total, page, pageSize: 50, users: [{ id, email, name, role, verified, createdAt, lastSeenAt, sessions }] }` |
| `GET /api/admin/user?id=` | admin | `{ user (+ roleGrantedAt), sessions: [{ id, label, userAgent, ip, lastSeenAt, createdAt }], requests }` |
| `POST /api/admin/user/role` | admin + `password` | `{ id, role: user\|educator, password }` → `{ user }`. `admin` no se da ni se quita por web (`403`), ni se puede tocar el propio rol |
| `POST /api/admin/user/verify` | admin + `password` | `{ id, password }` → `{ user }` |
| `POST /api/admin/user/logout-all` | admin + `password` | `{ id, password }` → `{ ok: true, closed }` |
| `GET /api/admin/requests?status=` | admin | `pending` (por defecto) \| `approved` \| `rejected` \| `all` → `{ requests: [{ id, user: { id, email, name }, institution, level, reason, status, note, createdAt, decidedAt }] }` |
| `POST /api/admin/request/decide` | admin + `password` | `{ id, approve: boolean, note?, password }` → `{ request }`; aprobar = rol `educator` y correo; `409 already_decided` |
| `GET /api/admin/audit?page=` | admin | `{ total, page, pageSize: 50, entries: [{ id, actor: { id, email } \| null, action, target: { id, email } \| null, detail, createdAt }] }` |

Seguridad de estas rutas:
- el único modo de crear o quitar un administrador es `php admin.php user:set-role <correo> <user|educator|admin>` (anota en `audit_log` con actor nulo);
- cada `POST /admin/*` pide la contraseña del administrador (`403 invalid_password`, mismo límite de intentos que borrar la cuenta) y anota la acción en `audit_log` en la misma transacción;
- límites (`rate_limits`): `educator_request` 3/día por cuenta, `educator_read` 120/min, `admin_read` 300/min y `admin_write` 60/h por administrador;
- el panel nunca consulta `records` ni hashes de contraseña (los `SELECT` nombran columnas);
- el contenido de educadores vive en `educator_content_dir` (fuera de la web y del repositorio; por defecto el de prueba `apps/api/educator-content.example/`), nunca se empaqueta en `dist-hostinger` y el `.htaccess` lo bloquea;
- `audit_log` no tiene claves foráneas: sobrevive al borrado de cuentas (solo guarda ids, acciones y la IP del administrador); `educator_requests` se borra en cascada con la cuenta.

**Cambio de contraseña obligatorio.** `users.must_change_password` (migración 003) se activa cuando un administrador pone una contraseña temporal (`php admin.php user:set-password <correo> --temporary`, o `install.php` con el `setup_token`: ver `DESPLIEGUE_HOSTINGER.md`). Con él activo, la sesión solo sirve para `/auth/me`, `/auth/logout`, `/auth/logout-all`, `/auth/change-password` y `/health`; todo lo demás responde `403 password_change_required`. Cambiarla (o restablecerla por correo) lo desactiva.

**App nativa (APK): token Bearer.** En el APK (origen `https://localhost`) las cookies de la API no sirven.
- `register` y `login` con `X-Lux-Client: android` (y `Origin` de `native_origins` o sin `Origin`) responden además `{ token }` y no ponen cookie. A los clientes web nunca se les devuelve.
- `Authorization: Bearer <token>` vale como alternativa a la cookie: misma tabla de sesiones y caducidades; `logout` y `logout-all` lo invalidan. Si llegan cookie y Bearer, manda el Bearer. Un Bearer mal formado, desconocido o caducado es `401`.
- Las peticiones con Bearer no dependen de cookies (no son CSRF-ables): no exigen `Origin` de la lista, pero sí `X-Lux`.
- CORS para `native_origins` (`https://localhost`, `capacitor://localhost`): `Allow-Origin` de ese origen, cabeceras `Authorization, Content-Type, X-Lux, X-Lux-Client` y **sin** `Allow-Credentials`. Ningún otro origen recibe CORS.

**Reglas de sincronización.**
- Cada registro es `(user_id, table, key)`, con `data` en JSON.
- `table` solo puede ser una de la lista blanca del apartado 1; las claves de `localStorage` van en la tabla `local`.
- Gana la escritura más reciente según `updatedAt`, en milisegundos y medido en el cliente. A igualdad, gana el servidor.
- Un borrado es un registro con `deleted: true` que conserva su `rev`, para que los demás dispositivos lo reciban.
- `rev` es un contador por usuario que crece con cada cambio aceptado.
- Límites:
  - un registro, como mucho 256 KB;
  - una petición, como mucho 2 MB y 1000 cambios;
  - cuota por usuario configurable (50 MB por defecto).

## 4. Seguridad

- **Contraseñas:**
  - se guardan con `password_hash` usando `PASSWORD_ARGON2ID` si está disponible, o `PASSWORD_BCRYPT` (coste 12) si no, y `password_needs_rehash` las actualiza al entrar;
  - la longitud mínima es de 8 caracteres;
  - se rechazan las de una lista corta de contraseñas comunes.
- **Sesiones:**
  - el token es aleatorio, de 32 bytes, y en la base de datos solo se guarda su SHA-256;
  - la cookie `lux_session` es `HttpOnly`, `Secure` (salvo en el `localhost` de desarrollo), `SameSite=Lax` y con `Path=/`;
  - caduca a los 30 días sin uso, con renovación al usarla, y nunca dura más de 180 días;
  - «Recordarme» desactivado deja una cookie de sesión del navegador y 24 h en el servidor;
  - se regenera al iniciar sesión y se puede cerrar sesión en todos los dispositivos.
- **Tokens de verificación y de restablecimiento:** son aleatorios, se guardan con hash, son de un solo uso y caducan (24 h la verificación, 1 h el restablecimiento).
- **Fuerza bruta:**
  - límite por IP y por correo en el inicio de sesión, el registro, la recuperación y el reenvío (tabla `rate_limits`);
  - respuestas en tiempo constante cuando el correo no existe (se ejecuta igualmente `password_verify` contra un hash ficticio).
- **Autorización en el servidor:** toda consulta de datos filtra por el `user_id` de la sesión, nunca por uno que mande el cliente. Hay pruebas de que un usuario no puede leer ni escribir datos de otro.
- **Validación en el servidor:** correo, longitudes, tipos, lista blanca de tablas y tamaños. En el cliente se valida lo mismo para dar mejores mensajes.
- **Base de datos:** solo consultas preparadas con PDO, nunca SQL concatenado.
- **Cabeceras en `.htaccess`:**
  - HTTPS obligatorio;
  - HSTS;
  - `X-Content-Type-Options` y `Referrer-Policy`;
  - CSP compatible con la app;
  - bloqueo del acceso web a `api/src`, a `config.local.php` y a cualquier `.sql`.
- **Auditoría de seguridad (2026-12):**
  - el limitador anota cada intento antes de decidir (sin carreras entre peticiones simultáneas), agrupa las IPv6 por prefijo /64 y solo cree a `ip_header` si la conexión viene de `trusted_proxies`;
  - el correo se valida como ASCII sin comillas ni dominios IP literales, también en el login, y en MySQL se compara en binario (migración 002); las claves de sincronización son `VARBINARY`;
  - el registro **sí revela** si un correo ya existe (`409 email_in_use`): se acepta por usabilidad y queda limitado por IP (10/h). El login y la recuperación no lo revelan;
  - restablecer la contraseña de una cuenta **nunca verificada** borra sus datos sincronizados (quien la creó no demostró ser dueño del correo) y cualquier cambio de contraseña anula los enlaces de restablecimiento pendientes;
  - los cuerpos deben ser `application/json` (si no, `415`) y un objeto con más de 5000 claves se rechaza antes de decodificarlo (`400`), para evitar el DoS por colisiones de hash de PHP;
  - la conexión MySQL fuerza el modo estricto y no admite varias sentencias; el saludo de los correos solo usa el nombre si parece un nombre (sin enlaces ni dominios).
- **Secretos:** las credenciales de la base de datos y del SMTP van en `config.local.php` **fuera de `public_html`** (o en variables de entorno). Nunca están en git; hay una plantilla `config.example.php`.
- **Errores:** en producción no se muestran trazas; se registran en un archivo de log fuera de `public_html`.

## 5. Experiencia de usuario

- **Pantallas nuevas:**
  - `/entrar/`;
  - `/registro/`;
  - `/recuperar/` (pedir enlace);
  - `/restablecer/?token=…`;
  - `/verificar/?token=…`;
  - `/cuenta/` (correo, verificación, cambiar contraseña, sesiones y cerrar en todas, borrar la cuenta, estado de la sincronización).
- **Diseño:** el mismo sistema de diseño (PageHeader, Switch, avisos, esqueletos).
- **Modo de cuentas** según una variable de compilación, `NEXT_PUBLIC_ACCOUNTS`:
  - `required` (la web pública): sin sesión, toda ruta lleva a `/entrar/`, salvo las pantallas de cuenta y las legales;
  - `optional`: la app funciona sin cuenta y Mi espacio ofrece «Inicia sesión para sincronizar»;
  - `off` (las pruebas e2e estáticas, por defecto): todo como hoy. En el APK el modo es siempre `optional` (se detecta en tiempo de ejecución) y la sesión va por token Bearer contra `NEXT_PUBLIC_NATIVE_API_BASE`.
- **Primera vez que alguien entra en un dispositivo con datos locales:** se le pregunta «Este dispositivo tiene N favoritas, M notas…: ¿unirlas a tu cuenta o empezar con lo que ya hay en tu cuenta?».
- **Al cerrar sesión:**
  1. se sincroniza lo pendiente;
  2. se borran del dispositivo los datos personales (no el contenido descargado);
  3. se vuelve a `/entrar/`.
- **Sesión caducada (401 durante el uso):** un aviso «Tu sesión ha caducado», un enlace a entrar, y los cambios se guardan en local hasta volver.
- **Indicador discreto en Mi espacio y en Cuenta:** «Sincronizado hace un momento», «Sin conexión: se sincronizará al volver» o «Sincronizando…».
- **PWA:** se mantiene la instalación. El service worker no cachea `/api/` y la app sigue funcionando sin conexión con los datos locales.

## 6. Despliegue (Hostinger)

1. En hPanel, crear una base de datos MySQL y su usuario, y un buzón de correo para el SMTP (`no-reply@tu-dominio`).
2. Crear `~/lux-config/config.local.php` (fuera de `public_html`) a partir de `apps/api/config.example.php`.
3. `pnpm build:web` con `NEXT_PUBLIC_ACCOUNTS=required` y `pnpm --filter @bc/api bundle`. El resultado, en `dist-hostinger/`, es `out/` más `api/` más `.htaccess`.
4. Subir `dist-hostinger/` a `public_html`, por el Administrador de archivos, por FTP o con la acción manual de GitHub `deploy-hostinger.yml` (FTP o SSH con secretos del repositorio).
5. Abrir `https://tu-dominio/api/install.php?token=…` una vez para crear las tablas (las migraciones son idempotentes) y después borrarlo, o ejecutar `php api/migrate.php` por SSH.
6. Activar el SSL gratuito en hPanel y forzar HTTPS.

Todo esto se detalla en `docs/DESPLIEGUE_HOSTINGER.md`, con la actualización, las copias de seguridad de la base de datos y la resolución de problemas.

## 7. Pruebas

- **API (PHP):** batería de pruebas con SQLite y el servidor embebido `php -S`, lanzada desde vitest (`apps/api/tests/*.test.ts`) para no añadir PHPUnit. Cubre:
  - registro, inicio y cierre de sesión;
  - persistencia y caducidad de la sesión, y cierre en todas;
  - verificación;
  - olvido y restablecimiento de contraseña, con el correo capturado en un buzón de archivos en local;
  - cambio de contraseña y borrado de la cuenta;
  - límites de intentos;
  - CSRF (sin cabecera ni `Origin`, rechazo);
  - **aislamiento entre usuarios**;
  - sincronización (último en escribir gana, borrados, paginación y cuotas).
- **Web:** pruebas unitarias del motor de sincronización (diferencias, aplicar, conflictos y cierre de sesión) y e2e de Playwright contra el servidor estático con `/api` hacia `php -S`:
  - registro → recargar → sigue dentro;
  - cerrar sesión;
  - un usuario A guarda una favorita y un usuario B no la ve;
  - A en un segundo contexto de navegador (otro «dispositivo») la recibe;
  - recuperar la contraseña con el enlace del buzón;
  - ruta protegida sin sesión → `/entrar/`.

## 8. Fuera de esta fase

- **Subir los archivos de libros importados (`bookFiles`):** el siguiente paso, con almacenamiento por usuario y cuota.
- **Inicio de sesión con Google y otros:** se pueden añadir sobre esta misma base.
