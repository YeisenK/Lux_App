# Plan: sección para educadores y panel de cuentas

Decisiones tomadas (2026-12-08):
- Acceso de educador **por solicitud aprobada por el administrador** (formulario + correo de aviso).
- El contenido de filosofía/fuentes lo **redacta Claude como borrador** marcado «en revisión»; el usuario lo revisa.
- Presentaciones: **modo presentación en Lux + exportar a PDF** (impresión del navegador). Sin PowerPoint.
- Panel en la misma web: **`yeisen.dev/lux/admin/`**, fuera del menú y fuera de la app Android.

Restricciones:
- Los paquetes de `content/` son públicos (jsDelivr). El contenido de educadores **nunca** va al repo público ni a `content/`:
  lo sirve la API tras comprobar el rol. En el repo solo hay **contenido de prueba** (`apps/api/educator-content.example/`);
  el real vive en `domains/yeisen.dev/lux-educadores/` (ruta en `config.local.php`: `educator_content_dir`).
- Privacidad: el panel **nunca** muestra `records` (lo sincronizado, diario incluido). Solo datos de la cuenta. Actualizar `PRIVACY.md`.
- La migración 004 se aplica a mano (install.php). El código debe **tolerar que la columna `role` no exista** todavía
  (tratar a todos como `user`) para que un despliegue automático antes de migrar no rompa `/auth/me`.

## E1. API (`apps/api`)

Migración `004_roles.{mysql,sqlite}.sql`:
- `users.role VARCHAR(16) NOT NULL DEFAULT 'user'` (`user` | `educator` | `admin`), `role_granted_at BIGINT NULL`, `role_granted_by BIGINT NULL`.
- `educator_requests(id, user_id FK, institution VARCHAR(190), level VARCHAR(60), reason TEXT, status 'pending'|'approved'|'rejected', note TEXT NULL, created_at, decided_at NULL, decided_by NULL)`; una sola `pending` por usuario.
- `audit_log(id, actor_id, action VARCHAR(40), target_user_id NULL, detail TEXT NULL, ip VARCHAR(64) NULL, created_at)`.

CLI: `php admin.php user:set-role <correo> <user|educator|admin>` (único modo de crear un admin).

Contrato (JSON; errores con el formato `ApiError` actual; CSRF/`X-Lux` y Bearer como el resto):

| Ruta | Rol | Respuesta |
|---|---|---|
| `GET /auth/me` | — | añade `user.role` |
| `GET /educator/request` | verificado | `{ request: {status, institution, level, reason, note, createdAt} \| null }` |
| `POST /educator/request` | verificado, no educador | `{institution, level, reason}` → `{ request }`; avisa al admin por correo |
| `GET /educator/catalog` | educator/admin | `{ items: [{id, kind:'topic'\|'source'\|'slides', title, summary, tags[], status:'draft'\|'review', updatedAt}] }` |
| `GET /educator/item?id=` | educator/admin | `{ item: {…, body (Markdown), sources:[{label,url}]} }` |
| `GET /admin/stats` | admin | `{ users, verified, educators, admins, pendingRequests, active30d, signupsByWeek:[{week:'2026-W49', count}] }` (12 semanas) |
| `GET /admin/users?q=&role=&verified=&page=` | admin | `{ total, page, pageSize:50, users:[{id,email,name,role,verified,createdAt,lastSeenAt,sessions}] }` |
| `GET /admin/user?id=` | admin | `{ user, sessions:[{id,label,userAgent,ip,lastSeenAt,createdAt}], requests:[…] }` |
| `POST /admin/user/role` | admin | `{id, role:'user'\|'educator'}` (no se puede dar ni quitar `admin` por web; ni tocarse a sí mismo) |
| `POST /admin/user/verify` | admin | `{id}` |
| `POST /admin/user/logout-all` | admin | `{id}` |
| `GET /admin/requests?status=pending` | admin | `{ requests:[{id,user:{id,email,name},institution,level,reason,status,createdAt}] }` |
| `POST /admin/request/decide` | admin | `{id, approve:boolean, note?}` → aprueba = rol educator + correo |
| `GET /admin/audit?page=` | admin | `{ entries:[{id,actor,action,target,detail,createdAt}] }` |

Todas las acciones `POST /admin/*` exigen además `password` (reautenticación) y quedan en `audit_log`. 403 `forbidden` si el rol no basta.
Límite de peticiones en `/educator/request` (3/día) y `/admin/*`.

Contenido de educadores: directorio con `index.json` (lista de items sin `body`) y `items/<id>.md` con *frontmatter*.
`apps/api/educator-content.example/` trae 2-3 items de prueba para tests y desarrollo.

## E2. Panel `/admin/` (web)

`app/admin/page.tsx` + `components/admin/*`: Resumen (tarjetas + gráfico de altas), Cuentas (tabla, búsqueda, filtros, detalle con acciones y confirmación + contraseña), Solicitudes, Registro. Sin enlace en el menú; en Android no existe (redirige a inicio). Sin rol admin → «No tienes acceso».

## E3. Sección «Educadores» (web y app)

- `/educadores/`: sin rol → explicación + formulario de solicitud (estado si ya la envió). Con rol → catálogo: **Temas** (filosofía), **Fuentes**, **Presentaciones**.
- `/educadores/item/?id=`: lectura en Markdown con aviso fijo **«Material en revisión, no verificado»**, fecha, fuentes y «Reportar un error» (mailto).
- Presentaciones: Markdown separado por `---` → diapositivas; pantalla completa, flechas/clic/deslizar; «Exportar PDF» con CSS de impresión (una diapositiva por página).
- Caché sin conexión en IndexedDB (tabla nueva en Dexie, versión nueva del esquema); se borra si `/auth/me` deja de dar el rol.
- Entrada en «Más» solo con sesión; en modo cuentas `off`, oculta.

## E4. Contenido

Borradores en `domains/yeisen.dev/lux-educadores/` (fuera del repo): temas de filosofía (Tomás de Aquino, Agustín, ley natural, las cinco vías, fe y razón…), fuentes primarias con licencia, presentaciones para alumnos. Estado `draft` hasta que el usuario lo revise.
