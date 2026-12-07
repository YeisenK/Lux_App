# Cuentas y sincronización (parte web)

Cliente de las cuentas de Lux y motor de sincronización. El contrato de la API y la seguridad están en
[PLAN_WEB_MULTIUSUARIO.md](PLAN_WEB_MULTIUSUARIO.md); la navegación, en [NAVEGACION.md](NAVEGACION.md).

## Modos (`NEXT_PUBLIC_ACCOUNTS`, al compilar)

| Modo | Efecto |
|---|---|
| `off` (por defecto) | Sin cuentas. **Ninguna** llamada a la API (`request()` lanza antes de tocar la red), sin ganchos ni temporizadores. La app es la de siempre (APK y e2e estáticas). Las pantallas de cuenta existen pero muestran «esta versión no usa cuentas». |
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

## Motor de sincronización (`src/lib/sync/`)

Local primero, sin tocar el esquema de Dexie (sigue en la versión 4).

- **Estado** en `localStorage`: `lux.sync.<userId>` = `{ rev, map, lastSyncAt }`, con `map` = `tabla:clave → "hash|updatedAt"`; `lux.sync.owner` = usuario dueño de los datos del dispositivo.
- **Ciclo** (`engine.ts`): 1) pull desde `rev` (paginado; se aplica con `bulkPut`/`bulkDelete`); 2) diferencias locales frente al mapa (nuevos, cambiados y borrados = tombstones); 3) push por lotes (≤300 cambios y ≤1,2 MB); 4) se actualiza el mapa. Si el servidor rechaza algo por `stale`, se relee todo y se acepta su versión. Nunca se fija `since` al `rev` del POST sin haber hecho pull.
- **`updatedAt`**: el del registro si existe y es posterior a lo ya enviado; si no, `Date.now()` al detectar el cambio.
- **Último en escribir gana** también en el cliente: al aplicar un registro recibido, si el local tiene cambios sin enviar y es más reciente, se conserva (y se envía). A igualdad gana el servidor.
- **Disparadores** (`controller.ts`): al iniciar sesión, al volver a la pestaña, al recuperar la conexión, cada 60 s si está visible y 2 s después de escribir (ganchos `creating/updating/deleting` de Dexie que solo programan el ciclo; las escrituras del propio motor no los disparan). Un solo ciclo a la vez: en memoria y entre pestañas con `navigator.locks`; `BroadcastChannel` avisa a otras pestañas.
- **Indicador**: «Sincronizado hace un momento», «Sincronizando…», «Sin conexión», «Error: reintentaremos».

### Qué se sincroniza

Tablas: `bookmarks`, `history`, `readingPosition`, `settings`, `repositories` (solo las añadidas por la persona), `dailyFavorites`, `dailyHistory`, `routines`, `routineLog`, `prayerFavorites`, `novenaProgress`, `rosarySessions`, `prayerHistory`, `importedBooks` (sin `coverBlob`), `annotations`, `userCollections`, `diaryEntries`, `luxFavorites`. Tabla `local` (claves de `localStorage`): `bc.settings`, `bc.lastRead`, `bc.hours.*`, `bc.adoracion.prefs.v1`, `bc.examen.nota.v1`, `lux.reader.prefs`, `lux.quoteOptions`, `bc.routines.seeded`.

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
- e2e estáticas (modo `off`): `rm -rf .next && pnpm build`, `PORT=46xx node scripts/serve-out.mjs` y `CI=1 E2E_BASE_URL=http://localhost:46xx npx playwright test -c playwright.static.config.ts`.
