/**
 * Servidor simulado EN MEMORIA que implementa el contrato de docs/PLAN_WEB_MULTIUSUARIO.md §3, solo para pruebas.
 * Varios usuarios, cada «dispositivo» con su propio bote de cookies (`server.client()`), CSRF por `X-Lux`,
 * último en escribir gana (a igualdad, el servidor), tombstones, `rev` por usuario y paginación.
 */
interface Rec { data: unknown; updatedAt: number; deleted: boolean; rev: number }
interface User { id: number; email: string; name: string | null; password: string; verified: boolean; createdAt: string; rev: number; records: Map<string, Rec> }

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
  /** Fuerza que la sesión de todos deje de valer. */
  expireAll(): void;
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const err = (status: number, error: string, message: string) => json(status, { error, message });
const publicUser = (u: User) => ({ id: u.id, email: u.email, name: u.name, verified: u.verified, createdAt: u.createdAt });

export function createMockServer(): MockServer {
  const users = new Map<number, User>();
  const sessions = new Map<string, { userId: number; label: string; createdAt: string }>();
  const tokens = new Map<string, { userId: number; kind: 'verify' | 'reset' }>();
  const mails: MockMail[] = [];
  const calls: string[] = [];
  let nextUser = 1;
  let nextTok = 1;
  const state = { down: false };
  const server: MockServer = {
    users, mails, calls, pageSize: 500,
    get down() { return state.down; },
    set down(v: boolean) { state.down = v; },
    recordsOf: (email) => [...users.values()].find((u) => u.email === email)!.records,
    expireAll: () => sessions.clear(),
    client() {
      let cookie: string | null = null;
      return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        if (state.down) throw new TypeError('fetch failed');
        const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'http://localhost');
        const method = (init?.method ?? 'GET').toUpperCase();
        const headers = new Headers(init?.headers);
        const path = url.pathname.replace(/^\/api/, '');
        calls.push(`${method} ${path}`);
        if (method !== 'GET' && headers.get('X-Lux') !== '1') return err(403, 'csrf', 'Petición no permitida.');
        const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
        const sess = cookie ? sessions.get(cookie) : undefined;
        const me = sess ? users.get(sess.userId) : undefined;
        const login = (u: User, label = 'Navegador de pruebas') => {
          cookie = `s${nextTok++}`;
          sessions.set(cookie, { userId: u.id, label, createdAt: new Date().toISOString() });
        };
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
          return json(201, { user: publicUser(u) });
        }
        if (path === '/auth/login' && method === 'POST') {
          const u = [...users.values()].find((x) => x.email === String(body.email ?? '').trim().toLowerCase());
          if (!u || u.password !== body.password) return err(401, 'invalid_credentials', 'Correo o contraseña incorrectos.');
          login(u);
          return json(200, { user: publicUser(u) });
        }
        if (path === '/auth/logout' && method === 'POST') {
          if (cookie) sessions.delete(cookie);
          cookie = null;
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
        if (path === '/account/password' && method === 'POST') {
          if (u.password !== body.current) return err(403, 'invalid_password', 'La contraseña actual no es correcta.');
          if (String(body.password ?? '').length < 8) return err(422, 'validation_error', 'La contraseña debe tener al menos 8 caracteres.');
          u.password = String(body.password);
          for (const [k, s] of sessions) if (s.userId === u.id && k !== cookie) sessions.delete(k);
          return new Response(null, { status: 204 });
        }
        if (path === '/account/sessions') {
          return json(200, { sessions: [...sessions].filter(([, s]) => s.userId === u.id).map(([k, s], i) => ({ id: i + 1, label: s.label, createdAt: s.createdAt, lastSeenAt: s.createdAt, current: k === cookie })) });
        }
        if (path === '/account' && method === 'DELETE') {
          if (u.password !== body.password) return err(403, 'invalid_password', 'La contraseña no es correcta.');
          users.delete(u.id);
          for (const [k, s] of sessions) if (s.userId === u.id) sessions.delete(k);
          cookie = null;
          return new Response(null, { status: 204 });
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
