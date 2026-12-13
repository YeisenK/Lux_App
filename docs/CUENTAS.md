# Cuentas y sincronización (parte web)

Cliente de las cuentas de Lux y motor de sincronización. El contrato de la API y la seguridad están en
[PLAN_WEB_MULTIUSUARIO.md](PLAN_WEB_MULTIUSUARIO.md); la navegación, en [NAVEGACION.md](NAVEGACION.md).

## Modos (`NEXT_PUBLIC_ACCOUNTS`, al compilar)

| Modo | Efecto |
|---|---|
| `off` (por defecto) | Sin cuentas. **Ninguna** llamada a la API (`request()` lanza antes de tocar la red), sin ganchos ni temporizadores. La app es la de siempre (e2e estáticas). Las pantallas de cuenta existen pero muestran «esta versión no usa cuentas». |
| `optional` | La app funciona sin cuenta. Mi espacio muestra una tarjeta («Inicia sesión para sincronizar» o el correo y el estado). |
| `required` | Sin sesión, toda ruta lleva a `/entrar/?next=…`, salvo `/entrar/`, `/registro/`, `/recuperar/`, `/restablecer/`, `/verificar/` y `/fuentes/`. Mientras se resuelve `me()`, pantalla de carga con el logotipo (no se pinta nada privado). Las pantallas de acceso van sin barra de la app. |

## Arquitectura del cliente

- `src/lib/account/config.ts`: modo, rutas públicas, `safeNext` (solo destinos internos).
- `src/lib/account/api.ts`: `fetch` con `credentials: 'include'`, `X-Lux: 1`, JSON, base `NEXT_PUBLIC_API_BASE ?? '/api'`.
  `ApiError` tipado (`kind`: network / timeout / http; `code`, `status`, `field`, `retryAfter`) con el `message` en español del servidor y mensajes propios para red caída o tiempo agotado. Un 401 (salvo credenciales incorrectas) avisa a `onUnauthorized`.
- `src/lib/account/session.tsx`: `AccountProvider` (en `providers.tsx`), React Query para `me()`. Estados `loading | anon | authed | expired`. Sin conexión al arrancar y con sesión recordada (`lux.account`), sigue como `authed` en modo sin conexión. Un 401 durante el uso pasa a `expired` con un aviso («Tu sesión ha caducado») y la acción «Entrar»; los cambios se guardan en local.
- `components/account/AccountGate.tsx`: guardia entre el layout y `AppShell` (en `off` es exactamente `<AppShell>`).
- Pantallas: `AuthViews.tsx` (entrar, registro, recuperar, restablecer, verificar), `CuentaView.tsx`, `AccountCard.tsx` (Mi espacio), `SyncFirstTimeSheet.tsx`.
- `src/sw.ts`: `/api/` es solo red (NetworkOnly); las pantallas nuevas son HTML estático precacheado y abren sin conexión.
- `components/account/ForcePasswordChange.tsx`: pantalla obligatoria «Cambia tu contraseña» (contraseña actual, nueva y repetir). Si `user.mustChangePassword`, `AccountGate` la muestra en cualquier ruta y en `optional` y `required`, sin la app detrás; solo se puede cambiar (`POST /auth/change-password`) o cerrar sesión. Mientras tanto no se sincroniza, y un `403 password_change_required` en cualquier llamada relee la sesión.
- `components/account/AccountSettingsGroup.tsx`: grupo «Cuenta» en Ajustes («Iniciar sesión para sincronizar» o el correo y el estado).

## App de Android (APK)

- **Detección** (`isNativeApp()` en `config.ts`, síncrona): `androidBridge`, el puente de WebKit o `CapacitorCustomPlatform`. En nativo el modo es `optional` (con `NEXT_PUBLIC_NATIVE_ACCOUNTS=off` se apaga): la app sigue funcionando sin cuenta, local primero. Para no desajustar la hidratación del HTML exportado (compilado en `off`), los componentes usan `useAccountsMode()` (`useSyncExternalStore`): al hidratar, el modo de la compilación; justo después, el real.
- **API**: `NEXT_PUBLIC_NATIVE_API_BASE` (por defecto `https://yeisen.dev/lux/api`), `credentials: 'omit'`, `X-Lux-Client: android` y `Authorization: Bearer <token>`. Nada de cookies.
- **Token** (`nativeAuth.ts`): lo devuelve la API al entrar o registrarse; se guarda en el almacenamiento privado de la app con `@capacitor/filesystem` (`Directory.Data`; `@capacitor/preferences` no está instalado y no se añade otra dependencia nativa), nunca en `localStorage` ni en la caché de React Query. Se borra al cerrar sesión, al cerrar en todos los dispositivos, al borrar la cuenta y con cualquier 401. Sin token, `me()` responde «sin sesión» sin tocar la red.
- La sincronización y la hoja de «primera vez» son las mismas que en la web. Acceso: Mi espacio (`AccountCard`) y Ajustes (`AccountSettingsGroup`).
- **Android**: `usesCleartextTraffic="false"` y sin `network_security_config`: HTTPS a `yeisen.dev` funciona con los certificados del sistema; no hace falta nada más (ni se permite texto plano).
- **Probar en el navegador**: `window.CapacitorCustomPlatform = { name: 'e2e', plugins: {} }` en un script de inicio hace que la app (y Capacitor) se crean nativas, con las implementaciones web de los plugins (ver la e2e «app nativa» de `e2e/accounts.spec.ts`).

## Motor de sincronización (`src/lib/sync/`)

Local primero. El motor no toca el esquema de Dexie (la versión 5 solo añade `educatorCache`, que no se sincroniza).

- **Estado** en `localStorage`: `lux.sync.<userId>` = `{ rev, map, lastSyncAt }`, con `map` = `tabla:clave → "hash|updatedAt"`; `lux.sync.owner` = usuario dueño de los datos del dispositivo.
- **Ciclo** (`engine.ts`): 1) pull desde `rev` (paginado; se aplica con `bulkPut`/`bulkDelete`); 2) diferencias locales frente al mapa (nuevos, cambiados y borrados = tombstones); 3) push por lotes (≤300 cambios y ≤1,2 MB); 4) se actualiza el mapa. Si el servidor rechaza algo por `stale`, se relee todo y se acepta su versión. Nunca se fija `since` al `rev` del POST sin haber hecho pull.
- **`updatedAt`**: el del registro si existe y es posterior a lo ya enviado; si no, `Date.now()` al detectar el cambio.
- **Último en escribir gana** también en el cliente: al aplicar un registro recibido, si el local tiene cambios sin enviar y es más reciente, se conserva (y se envía). A igualdad gana el servidor.
- **Disparadores** (`controller.ts`): al iniciar sesión, al volver a la pestaña, al recuperar la conexión, cada 60 s si está visible y 2 s después de escribir (ganchos `creating/updating/deleting` de Dexie que solo programan el ciclo; las escrituras del propio motor no los disparan). Un solo ciclo a la vez: en memoria y entre pestañas con `navigator.locks`; `BroadcastChannel` avisa a otras pestañas.
- **Indicador**: «Sincronizado hace un momento», «Sincronizando…», «Sin conexión», «Error: reintentaremos».

### Qué se sincroniza

Tablas: `bookmarks`, `history`, `readingPosition`, `settings`, `repositories` (solo las añadidas por la persona), `dailyFavorites`, `dailyHistory`, `routines`, `routineLog`, `prayerFavorites`, `novenaProgress`, `rosarySessions`, `prayerHistory`, `importedBooks` (sin `coverBlob`), `annotations`, `userCollections`, `diaryEntries`, `luxFavorites`, `saintCompanions` (santos que te acompañan; las fichas ampliadas `saintDetails` no se sincronizan y se borran al cerrar sesión), `memorials` («En memoria»: nombre, parentesco, fecha y nota privada de los difuntos). Tabla `local` (claves de `localStorage`): `bc.settings`, `bc.lastRead`, `bc.hours.*`, `bc.adoracion.prefs.v1`, `bc.examen.nota.v1`, `lux.reader.prefs`, `lux.quoteOptions`, `bc.routines.seeded`, `lux.saints.discovery.v1`.

**No** se sincroniza: `bookFiles` (los archivos de libros se quedan en el dispositivo donde se importaron), el contenido y los paquetes descargados, `bc.onboarding.v1` ni nada de `lux.sync.*`.

### Decisiones

- **`history` y `prayerHistory` (`++id`)**: la clave remota se deriva del contenido (`readAt|version|book|chapter` y `at|key`). Es igual en todos los dispositivos, no hace falta guardar un id extra ni cambiar el esquema; el `id` local no viaja. Dos filas idénticas colapsan en una.
- **Diario**: `diaryEntries` está en claro en Dexie (el cifrado de `lib/diary/crypto.ts` solo se usa en las copias de seguridad). Se sincroniza **tal cual, sin cifrar en el cliente**: el servidor puede leerlo. Una mejora futura es cifrarlo en el cliente con una clave derivada de una frase.
- **Rutinas predeterminadas**: se crean con ids aleatorios; en `required` se difieren hasta la primera sincronización para no duplicarlas entre dispositivos. En `optional`, unir los datos de un dispositivo que ya las tiene puede duplicarlas.

### Primera vez, cambio de usuario y cierre de sesión

- **Primera vez con datos locales** (sin dueño previo): hoja «Este dispositivo tiene N favoritas, M notas…» con «Unir a mi cuenta» (push de todo, combinando) o «Usar solo lo de mi cuenta» (borra lo personal local y baja lo de la cuenta). Hasta elegir no se sincroniza.
- **Otro usuario en el mismo dispositivo**: se borran los datos personales del anterior antes de empezar; nunca se mezclan.
- **Cerrar sesión**: sincroniza lo pendiente (máx. 8 s; si no se pudo y quedan cambios, avisa y permite «Cerrar sesión igualmente»), cierra en el servidor, borra tablas personales y claves de usuario (no el contenido ni los paquetes), limpia el estado y va a `/entrar/`.

## Probar en local

```bash
pnpm --filter @bc/api dev                         # API PHP en 127.0.0.1:8787
cd apps/web
NEXT_PUBLIC_ACCOUNTS=required pnpm build          # o optional
API_PROXY=http://127.0.0.1:8787 PORT=4620 node scripts/serve-out.mjs
```

`API_PROXY` reenvía `/api/*` (método, cabeceras, cookies y cuerpo) a la API: web y API comparten origen, como en Hostinger. Si la API valida `Origin`, permite `http://localhost:4620`.

- Unitarias: `pnpm --filter @bc/web test` (motor con `fake-indexeddb` y `sync/mockServer.ts`, un servidor en memoria con varios usuarios que implementa el contrato).
- e2e de cuentas (necesitan la API real; se saltan sin `E2E_API`):
  `E2E_API=1 E2E_BASE_URL=http://localhost:4620 E2E_MAILDIR=<directorio de correos de la API> npx playwright test -c playwright.accounts.config.ts`
  - Contraseña temporal: añade `E2E_SETUP_TOKEN=<setup_token de la API>` (usa `install.php` por el proxy).
  - App nativa simulada: compila además con `NEXT_PUBLIC_NATIVE_API_BASE=http://127.0.0.1:<puerto API>/api`, pon en la API `'native_origins' => ['http://127.0.0.1:4620']` y añade `E2E_NATIVE_BASE_URL=http://127.0.0.1:4620 E2E_NATIVE_API_BASE=http://127.0.0.1:<puerto API>/api` (la misma web en otro origen, que habla directamente con la API por Bearer).
- e2e estáticas (modo `off`): `rm -rf .next && pnpm build`, `PORT=46xx node scripts/serve-out.mjs` y `CI=1 E2E_BASE_URL=http://localhost:46xx npx playwright test -c playwright.static.config.ts`.

## Roles, educadores y panel (E2/E3, ver [PLAN_EDUCADORES.md](PLAN_EDUCADORES.md))

- `user.role` (`user` | `educator` | `admin`; si falta, `user`) viaja en `/auth/me` y se recuerda en `lux.account` para el modo sin conexión (`lib/account/roles.ts`).
- `/educadores/` y `/educadores/item/?id=`: `components/educators/*`, cliente en `lib/educators/*`. Las presentaciones (`kind: 'slides'`) parten el Markdown por líneas `---` (`parseSlides`), se presentan a pantalla completa y se exportan a PDF con `window.print()` y CSS `@media print` (`educators.css`: A4 horizontal, una diapositiva por página).
- Caché sin conexión: tabla Dexie `educatorCache` (catálogo e items). Se borra al cerrar sesión, al borrar la cuenta, si `me()` ya no da rol, con un 401 o con un 403 del catálogo/item. No entra en la sincronización ni en las copias de seguridad.
- «Reportar un error»: `mailto:` a `NEXT_PUBLIC_EDU_REPORT_EMAIL` (buzón genérico del proyecto, nunca el correo de una persona). TODO: fijarlo; sin él se muestra un texto en vez del enlace.
- `/admin/` (`components/admin/*`, cliente `lib/admin/api.ts`): Resumen, Cuentas, Solicitudes y Registro. Sin enlace en menús; en Android redirige a inicio, con cuentas `off` dice «No disponible», sin rol `admin` dice «No tienes acceso». Cada acción POST pide la contraseña (`ConfirmAction`). Nunca se piden ni se muestran los `records` sincronizados.
