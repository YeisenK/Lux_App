/**
 * Servidor simulado EN MEMORIA que implementa el contrato de docs/PLAN_WEB_MULTIUSUARIO.md §3, solo para pruebas.
 * Varios usuarios, cada «dispositivo» con su propio bote de cookies (`server.client()`), CSRF por `X-Lux`,
 * último en escribir gana (a igualdad, el servidor), tombstones, `rev` por usuario y paginación.
 * App nativa: con `X-Lux-Client: android` entrar devuelve `token` (sin cookie) y se acepta `Authorization: Bearer`
 * (si viene, manda sobre la cookie). Contraseña temporal: `setTemporaryPassword` y 403 `password_change_required`.
 */
interface Rec { data: unknown; updatedAt: number; deleted: boolean; rev: number }
interface User { id: number; email: string; name: string | null; password: string; verified: boolean; createdAt: string; rev: number; records: Map<string, Rec>; mustChange?: boolean; role?: 'user' | 'educator' | 'admin'; lastSeenAt?: string }
interface EduRequest { id: number; userId: number; institution: string; level: string; reason: string; status: 'pending' | 'approved' | 'rejected'; note: string | null; createdAt: string }
export interface MockItem { id: string; kind: 'topic' | 'source' | 'slides'; title: string; summary: string; tags: string[]; status: 'draft' | 'review'; updatedAt: string; body: string; sources: { label: string; url?: string }[] }

export interface MockMail { to: string; kind: 'verify' | 'reset'; token: string }
export interface MockServer {
  /** Un «dispositivo»: su `fetch` guarda su propia cookie de sesión. */
  client(): typeof fetch;
  users: Map<number, User>;
  mails: MockMail[];
  /** Registros de un usuario (para comprobar el aislamiento). */
  recordsOf(email: string): Map<string, Rec>;
  /** Peticiones recibidas (método y ruta). */
  calls: string[];
  pageSize: number;
  /** Simula caída de red. */
  down: boolean;
  /** Tablas que este «servidor antiguo» aún no conoce: se rechazan con `table_not_allowed`. */
  unknownTables: Set<string>;
  /** Fuerza que la sesión de todos deje de valer. */
  expireAll(): void;
  /** Como admin.php: contraseña temporal, cambio obligatorio y cierre de todas sus sesiones. */
  setTemporaryPassword(email: string, password: string): void;
  /** Como `php admin.php user:set-role`: único modo de crear un admin. */
  setRole(email: string, role: 'user' | 'educator' | 'admin'): void;
  /** Contenido de educadores de prueba (`GET /educator/*`). */
  eduItems: MockItem[];
  eduRequests: EduRequest[];
  audit: { id: number; actor: { id: number | string; email: string } | null; action: string; target: { id: number | string; email: string } | null; detail: Record<string, unknown> | null; createdAt: string }[];
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const err = (status: number, error: string, message: string) => json(status, { error, message });
const publicUser = (u: User) => ({ id: u.id, email: u.email, name: u.name, verified: u.verified, createdAt: u.createdAt, role: u.role ?? 'user', ...(u.mustChange ? { mustChangePassword: true } : {}) });
const PASSWORD_CHANGE_ROUTES = ['/health', '/auth/me', '/auth/logout', '/auth/logout-all', '/auth/change-password'];

export function createMockServer(): MockServer {
  const users = new Map<number, User>();
  const sessions = new Map<string, { userId: number; label: string; createdAt: string }>();
  const tokens = new Map<string, { userId: number; kind: 'verify' | 'reset' }>();
  const mails: MockMail[] = [];
  const calls: string[] = [];
  const eduItems: MockItem[] = [
    { id: 'tomas-cinco-vias', kind: 'topic', title: 'Las cinco vías', summary: 'Resumen de prueba', tags: ['tomas'], status: 'draft', updatedAt: '2026-12-01T10:00:00Z', body: '## Las cinco vías\n\nTexto de prueba.', sources: [{ label: 'Suma Teológica, I, q.2, a.3', url: 'https://example.org/suma' }] },
    { id: 'confesiones', kind: 'source', title: 'Confesiones', summary: 'Fuente de prueba', tags: [], status: 'review', updatedAt: '2026-12-02T10:00:00Z', body: 'Fuente.', sources: [] },
    { id: 'ley-natural', kind: 'slides', title: 'Ley natural', summary: 'Presentación de prueba', tags: [], status: 'draft', updatedAt: '2026-12-03T10:00:00Z', body: '# Uno\n\n---\n\n# Dos\n\n---\n\n# Tres', sources: [] },
  ];
  const eduRequests: EduRequest[] = [];
  const audit: MockServer['audit'] = [];
  let nextReq = 1;
  let nextUser = 1;
  let nextTok = 1;
  const state = { down: false };
  const server: MockServer = {
    users, mails, calls, pageSize: 500, unknownTables: new Set<string>(), eduItems, eduRequests, audit,
    setRole(email, role) { [...users.values()].find((x) => x.email === email)!.role = role; },
    get down() { return state.down; },
    set down(v: boolean) { state.down = v; },
    recordsOf: (email) => [...users.values()].find((u) => u.email === email)!.records,
    expireAll: () => sessions.clear(),
    setTemporaryPassword(email, password) {
      const u = [...users.values()].find((x) => x.email === email)!;
      u.password = password;
      u.mustChange = true;
      for (const [k, s] of sessions) if (s.userId === u.id) sessions.delete(k);
    },
    client() {
      let cookie: string | null = null;
      return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        if (state.down) throw new TypeError('fetch failed');
        const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'http://localhost');
        const method = (init?.method ?? 'GET').toUpperCase();
        const headers = new Headers(init?.headers);
        const path = url.pathname.replace(/^(?:\/[^/]+)*?\/api(?=\/|$)/, '');
        calls.push(`${method} ${path}`);
        if (method !== 'GET' && headers.get('X-Lux') !== '1') return err(403, 'csrf', 'Petición no permitida.');
        const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
        const native = headers.get('X-Lux-Client') === 'android';
        const bearer = /^Bearer\s+(\S+)$/i.exec(headers.get('Authorization') ?? '')?.[1];
        // Con Bearer, solo cuenta el Bearer; sin credenciales («omit») no viaja la cookie.
        const key = headers.has('Authorization') ? bearer ?? null : init?.credentials === 'omit' ? null : cookie;
        const sess = key ? sessions.get(key) : undefined;
        const me = sess ? users.get(sess.userId) : undefined;
        let issued: string | null = null;
        const login = (u: User, label = 'Navegador de pruebas') => {
          const t = (nextTok++).toString(16).padStart(64, 'a');
          sessions.set(t, { userId: u.id, label: native ? 'App Lux en Android' : label, createdAt: new Date().toISOString() });
          if (native) issued = t;
          else cookie = t;
        };
        const withToken = (o: Record<string, unknown>) => (issued ? { ...o, token: issued } : o);
        const mail = (u: User, kind: MockMail['kind']) => {
          const token = `tok${nextTok++}`;
          tokens.set(token, { userId: u.id, kind });
          mails.push({ to: u.email, kind, token });
        };
        const auth = (): User | Response => me ?? err(401, 'unauthenticated', 'Necesitas iniciar sesión.');

        if (path === '/health') return json(200, { ok: true, db: true });
        if (path === '/auth/register' && method === 'POST') {
          const email = String(body.email ?? '').trim().toLowerCase();
          const password = String(body.password ?? '');
          if (!/^\S+@\S+\.\S+$/.test(email)) return err(422, 'validation_error', 'El correo no es válido.');
          if (password.length < 8) return err(422, 'validation_error', 'La contraseña debe tener al menos 8 caracteres.');
          if ([...users.values()].some((u) => u.email === email)) return err(409, 'email_in_use', 'Ya existe una cuenta con ese correo.');
          const u: User = { id: nextUser++, email, name: typeof body.name === 'string' && body.name ? body.name : null, password, verified: false, createdAt: new Date().toISOString(), rev: 0, records: new Map() };
          users.set(u.id, u);
          login(u);
          mail(u, 'verify');
          return json(201, withToken({ user: publicUser(u) }));
        }
        if (path === '/auth/login' && method === 'POST') {
          const u = [...users.values()].find((x) => x.email === String(body.email ?? '').trim().toLowerCase());
          if (!u || u.password !== body.password) return err(401, 'invalid_credentials', 'Correo o contraseña incorrectos.');
          login(u);
          return json(200, withToken({ user: publicUser(u) }));
        }
        if (path === '/auth/logout' && method === 'POST') {
          if (key) sessions.delete(key);
          if (key === cookie) cookie = null;
          return new Response(null, { status: 204 });
        }
        if (path === '/auth/forgot' && method === 'POST') {
          const u = [...users.values()].find((x) => x.email === String(body.email ?? '').trim().toLowerCase());
          if (u) mail(u, 'reset');
          return new Response(null, { status: 204 });
        }
        if (path === '/auth/reset' && method === 'POST') {
          const t = tokens.get(String(body.token));
          if (!t || t.kind !== 'reset') return err(400, 'invalid_token', 'El enlace no es válido o ha caducado.');
          const password = String(body.password ?? '');
          if (password.length < 8) return err(422, 'validation_error', 'La contraseña debe tener al menos 8 caracteres.');
          tokens.delete(String(body.token));
          users.get(t.userId)!.password = password;
          users.get(t.userId)!.mustChange = false;
          for (const [k, s] of sessions) if (s.userId === t.userId) sessions.delete(k);
          return new Response(null, { status: 204 });
        }
        if (path === '/auth/verify' && method === 'POST') {
          const t = tokens.get(String(body.token));
          if (!t || t.kind !== 'verify') return err(400, 'invalid_token', 'El enlace no es válido o ha caducado.');
          tokens.delete(String(body.token));
          const u = users.get(t.userId)!;
          u.verified = true;
          return json(200, { user: publicUser(u) });
        }
        // A partir de aquí hace falta sesión.
        const u = auth();
        if (u instanceof Response) return u;
        if (u.mustChange && !PASSWORD_CHANGE_ROUTES.includes(path)) return err(403, 'password_change_required', 'Tienes que cambiar tu contraseña antes de continuar.');
        if (path === '/auth/me') return json(200, { user: publicUser(u) });
        if (path === '/auth/logout-all' && method === 'POST') {
          for (const [k, s] of sessions) if (s.userId === u.id) sessions.delete(k);
          cookie = null;
          return new Response(null, { status: 204 });
        }
        if (path === '/auth/resend-verification' && method === 'POST') {
          if (!u.verified) mail(u, 'verify');
          return new Response(null, { status: 204 });
        }
        if ((path === '/account/password' || path === '/auth/change-password') && method === 'POST') {
          if (u.password !== body.current) return err(403, 'invalid_password', 'La contraseña actual no es correcta.');
          if (String(body.password ?? '').length < 8) return err(422, 'validation_error', 'La contraseña debe tener al menos 8 caracteres.');
          if (body.password === body.current) return err(422, 'validation_error', 'La nueva contraseña debe ser distinta de la actual.');
          u.password = String(body.password);
          u.mustChange = false;
          for (const [k, s] of sessions) if (s.userId === u.id && k !== key) sessions.delete(k);
          return new Response(null, { status: 204 });
        }
        if (path === '/account/sessions') {
          return json(200, { sessions: [...sessions].filter(([, s]) => s.userId === u.id).map(([k, s], i) => ({ id: i + 1, label: s.label, createdAt: s.createdAt, lastSeenAt: s.createdAt, current: k === key })) });
        }
        if (path === '/account' && method === 'DELETE') {
          if (u.password !== body.password) return err(403, 'invalid_password', 'La contraseña no es correcta.');
          users.delete(u.id);
          for (const [k, s] of sessions) if (s.userId === u.id) sessions.delete(k);
          cookie = null;
          return new Response(null, { status: 204 });
        }
        if (path.startsWith('/educator/')) {
          const role = u.role ?? 'user';
          if (path === '/educator/request' && method === 'GET') {
            const r = eduRequests.filter((x) => x.userId === u.id).at(-1);
            return json(200, { request: r ? { status: r.status, institution: r.institution, level: r.level, reason: r.reason, note: r.note, createdAt: r.createdAt } : null });
          }
          if (path === '/educator/request' && method === 'POST') {
            if (!u.verified) return err(403, 'forbidden', 'Verifica tu correo primero.');
            if (role !== 'user') return err(409, 'already_educator', 'Ya tienes acceso.');
            if (eduRequests.some((x) => x.userId === u.id && x.status === 'pending')) return err(409, 'request_pending', 'Ya tienes una solicitud pendiente.');
            const r: EduRequest = { id: nextReq++, userId: u.id, institution: String(body.institution ?? ''), level: String(body.level ?? ''), reason: String(body.reason ?? ''), status: 'pending', note: null, createdAt: new Date().toISOString() };
            eduRequests.push(r);
            return json(201, { request: { status: r.status, institution: r.institution, level: r.level, reason: r.reason, note: null, createdAt: r.createdAt } });
          }
          if (role === 'user') return err(403, 'forbidden', 'No tienes permiso para hacer esto.');
          if (path === '/educator/catalog') return json(200, { items: eduItems.map(({ body: _b, sources: _s, ...rest }) => rest) });
          if (path === '/educator/item') {
            const it = eduItems.find((x) => x.id === url.searchParams.get('id'));
            return it ? json(200, { item: it }) : err(404, 'not_found', 'No se encontró lo que buscabas.');
          }
        }
        if (path.startsWith('/admin/')) {
          if (u.role !== 'admin') return err(403, 'forbidden', 'No tienes permiso para hacer esto.');
          const row = (x: User) => ({ id: x.id, email: x.email, name: x.name, role: x.role ?? 'user', verified: x.verified, createdAt: x.createdAt, lastSeenAt: x.lastSeenAt ?? null, sessions: [...sessions.values()].filter((s) => s.userId === x.id).length });
          if (path === '/admin/stats') {
            const all = [...users.values()];
            return json(200, { users: all.length, verified: all.filter((x) => x.verified).length, educators: all.filter((x) => x.role === 'educator').length, admins: all.filter((x) => x.role === 'admin').length, pendingRequests: eduRequests.filter((x) => x.status === 'pending').length, active30d: all.length, signupsByWeek: Array.from({ length: 12 }, (_, i) => ({ week: `2026-W${String(38 + i).padStart(2, '0')}`, count: i === 11 ? all.length : 0 })) });
          }
          if (path === '/admin/users') {
            const q = (url.searchParams.get('q') ?? '').toLowerCase();
            const role = url.searchParams.get('role');
            const ver = url.searchParams.get('verified');
            const list = [...users.values()].filter((x) => (!q || x.email.includes(q) || (x.name ?? '').toLowerCase().includes(q)) && (!role || (x.role ?? 'user') === role) && (ver === null || ver === '' || x.verified === (ver === '1')));
            const page = Math.max(1, Number(url.searchParams.get('page') ?? 1));
            return json(200, { total: list.length, page, pageSize: 50, users: list.slice((page - 1) * 50, page * 50).map(row) });
          }
          if (path === '/admin/user' && method === 'GET') {
            const t = users.get(Number(url.searchParams.get('id')));
            if (!t) return err(404, 'not_found', 'No se encontró lo que buscabas.');
            return json(200, { user: row(t), sessions: [...sessions].filter(([, s]) => s.userId === t.id).map(([, s], i) => ({ id: i + 1, label: s.label, userAgent: 'UA de pruebas', ip: '127.0.0.1', lastSeenAt: s.createdAt, createdAt: s.createdAt })), requests: [] });
          }
          if (path === '/admin/requests') {
            return json(200, { requests: eduRequests.filter((x) => x.status === (url.searchParams.get('status') ?? 'pending')).map((x) => { const t = users.get(x.userId)!; return { id: x.id, user: { id: t.id, email: t.email, name: t.name }, institution: x.institution, level: x.level, reason: x.reason, status: x.status, createdAt: x.createdAt }; }) });
          }
          if (path === '/admin/audit') return json(200, { entries: audit });
          if (method === 'POST') {
            // Toda acción de administración exige la contraseña (reautenticación) y queda en el registro.
            if (u.password !== body.password) return err(403, 'invalid_password', 'La contraseña no es correcta.');
            const log = (action: string, target: User | undefined, detail: Record<string, unknown> | null = null) => audit.push({ id: audit.length + 1, actor: { id: u.id, email: u.email }, action, target: target ? { id: target.id, email: target.email } : null, detail, createdAt: new Date().toISOString() });
            if (path === '/admin/request/decide') {
              const r = eduRequests.find((x) => x.id === Number(body.id));
              if (!r || r.status !== 'pending') return err(404, 'not_found', 'No se encontró lo que buscabas.');
              r.status = body.approve ? 'approved' : 'rejected';
              r.note = typeof body.note === 'string' ? body.note : null;
              const t = users.get(r.userId)!;
              if (body.approve) t.role = 'educator';
              log(body.approve ? 'request_approve' : 'request_reject', t, { requestId: r.id });
              return new Response(null, { status: 204 });
            }
            const t = users.get(Number(body.id));
            if (!t) return err(404, 'not_found', 'No se encontró lo que buscabas.');
            if (path === '/admin/user/role') {
              if (t.id === u.id || t.role === 'admin' || (body.role !== 'user' && body.role !== 'educator')) return err(403, 'forbidden', 'No tienes permiso para hacer esto.');
              t.role = body.role;
              log('user_role', t, { to: String(body.role) });
              return new Response(null, { status: 204 });
            }
            if (path === '/admin/user/verify') { t.verified = true; log('user_verify', t); return new Response(null, { status: 204 }); }
            if (path === '/admin/user/logout-all') { for (const [k, s] of sessions) if (s.userId === t.id) sessions.delete(k); log('user_logout_all', t); return new Response(null, { status: 204 }); }
          }
        }
        if (path === '/sync' && method === 'GET') {
          const since = Number(url.searchParams.get('since') ?? 0);
          const all = [...u.records].filter(([, r]) => r.rev > since).sort((a, b) => a[1].rev - b[1].rev);
          const page = all.slice(0, server.pageSize);
          const records = page.map(([k, r]) => {
            const i = k.indexOf(':');
            return { table: k.slice(0, i), key: k.slice(i + 1), data: r.data, updatedAt: r.updatedAt, deleted: r.deleted, rev: r.rev };
          });
          return json(200, { records, rev: page.length ? page[page.length - 1]![1].rev : u.rev, more: all.length > page.length });
        }
        if (path === '/sync' && method === 'POST') {
          const changes = (body.changes ?? []) as { table: string; key: string; data: unknown; updatedAt: number; deleted: boolean }[];
          if (changes.length > 1000) return err(413, 'too_many', 'Demasiados cambios en una petición.');
          let applied = 0;
          const rejected: { table: string; key: string; reason: string }[] = [];
          for (const c of changes) {
            if (server.unknownTables.has(c.table)) { rejected.push({ table: c.table, key: c.key, reason: 'table_not_allowed' }); continue; }
            const k = `${c.table}:${c.key}`;
            const cur = u.records.get(k);
            if (cur && cur.updatedAt >= c.updatedAt) { rejected.push({ table: c.table, key: c.key, reason: 'stale' }); continue; }
            u.records.set(k, { data: c.deleted ? null : c.data, updatedAt: c.updatedAt, deleted: !!c.deleted, rev: ++u.rev });
            applied++;
          }
          return json(200, { rev: u.rev, applied, rejected });
        }
        return err(404, 'not_found', 'No encontrado.');
      };
    },
  };
  return server;
}
