// Utilidades de las pruebas de la API: servidor PHP embebido, cliente con tarro de cookies y buzón de archivos.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { createRequire } from 'node:module';
import { createConnection, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const API_DIR = resolve(import.meta.dirname, '..');
/** Binario de PHP (se puede cambiar con PHP_BIN, p. ej. un envoltorio que cargue pdo_sqlite). */
export const PHP = process.env.PHP_BIN || 'php';

/** ¿Tiene PHP las extensiones necesarias? Si no, las pruebas se saltan (salvo LUX_REQUIRE_PHP=1). */
export function phpAvailable(ext = 'pdo_sqlite'): boolean {
  const r = spawnSync(PHP, ['-r', `exit(extension_loaded('${ext}') && PHP_VERSION_ID >= 80100 ? 0 : 1);`]);
  if (r.status === 0) return true;
  if (process.env.LUX_REQUIRE_PHP === '1') throw new Error(`PHP 8.1+ con ${ext} es obligatorio (LUX_REQUIRE_PHP=1)`);
  console.warn(`[@bc/api] PHP 8.1+ con ${ext} no disponible: se saltan las pruebas de la API.`);
  return false;
}

export async function freePort(): Promise<number> {
  return new Promise((res, rej) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => res(p));
    });
    s.on('error', rej);
  });
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Json = Record<string, any>;

export interface Server {
  url: string;
  origin: string;
  dir: string;
  mailDir: string;
  dbPath: string;
  configPath: string;
  config: Json;
  proc: ChildProcess;
  stop(): Promise<void>;
}

export interface StartOptions {
  /** Se fusiona (en profundidad) sobre la configuración de prueba. */
  config?: Json;
  /** Se ejecuta después de las migraciones y antes de arrancar el servidor. */
  migrate?: boolean;
}

function merge(a: Json, b: Json): Json {
  const out: Json = { ...a };
  for (const [k, v] of Object.entries(b)) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && typeof a[k] === 'object' && !Array.isArray(a[k]) ? merge(a[k], v) : v;
  }
  return out;
}

export function baseConfig(dir: string, origin: string): Json {
  const big = [100000, 60];
  return {
    env: 'production',
    app_url: origin,
    allowed_origins: [origin],
    setup_token: 'token-de-prueba-0123456789',
    log_file: join(dir, 'api.log'),
    quota_bytes: 50 * 1024 * 1024,
    db: { driver: 'sqlite', path: join(dir, 'test.sqlite') },
    mail: { driver: 'file', from: 'no-reply@lux.test', from_name: 'Lux', dir: join(dir, 'mail') },
    // Costes bajos para que las pruebas sean rápidas
    password: { bcrypt_cost: 4, argon2_memory: 1024, argon2_time: 1 },
    session: { touch_interval: 0 },
    rate_limits: {
      login_ip: big, login_email: big, register_ip: big, forgot_ip: big, forgot_email: big,
      resend_user: big, resend_cooldown: big, password_user: big, reset_ip: big, verify_ip: big,
    },
  };
}

export async function startServer(opts: StartOptions = {}): Promise<Server> {
  const dir = mkdtempSync(join(tmpdir(), 'lux-api-'));
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  const config = merge(baseConfig(dir, origin), opts.config ?? {});
  mkdirSync(join(dir, 'mail'), { recursive: true });
  const configPath = join(dir, 'config.php');
  writeFileSync(join(dir, 'config.json'), JSON.stringify(config));
  writeFileSync(configPath, "<?php return json_decode(file_get_contents(__DIR__ . '/config.json'), true);\n");
  const env = { ...process.env, LUX_CONFIG: configPath, PHP_CLI_SERVER_WORKERS: '4' };
  if (opts.migrate !== false) {
    const m = spawnSync(PHP, ['migrate.php'], { cwd: API_DIR, env, encoding: 'utf8' });
    if (m.status !== 0) throw new Error(`migrate.php falló: ${m.stderr || m.stdout}`);
  }
  const proc = spawn(PHP, ['-S', `127.0.0.1:${port}`, 'router-dev.php'], { cwd: API_DIR, env, stdio: 'ignore' });
  const srv: Server = {
    url: origin,
    origin,
    dir,
    mailDir: join(dir, 'mail'),
    dbPath: join(dir, 'test.sqlite'),
    configPath,
    config,
    proc,
    async stop() {
      proc.kill('SIGKILL');
      await new Promise((r) => (proc.exitCode !== null ? r(null) : proc.once('exit', r)));
      rmSync(dir, { recursive: true, force: true });
    },
  };
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`${origin}/api/health`);
      if (r.status > 0) return srv; // cualquier respuesta (el health da 503 si aún no hay esquema)
    } catch {
      /* aún arrancando */
    }
    await sleep(100);
  }
  await srv.stop();
  throw new Error('El servidor PHP no arrancó');
}

export interface Res {
  status: number;
  body: any;
  headers: Headers;
  setCookies: string[];
}

export interface ReqOptions {
  headers?: Record<string, string>;
  /** No enviar X-Lux */
  noLux?: boolean;
  /** undefined = origen del servidor; null = sin Origin; otro valor = ese Origin */
  origin?: string | null;
  referer?: string;
}

/** Cliente HTTP con tarro de cookies manual (simula un navegador o dispositivo). */
export class Client {
  jar = new Map<string, string>();
  constructor(public srv: Server) {}

  cookieHeader(): string {
    return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  get session(): string | undefined {
    return this.jar.get('lux_session');
  }

  async req(method: string, path: string, body?: unknown, o: ReqOptions = {}): Promise<Res> {
    const headers: Record<string, string> = { ...(o.headers ?? {}) };
    if (method !== 'GET' && method !== 'HEAD') {
      if (!o.noLux) headers['X-Lux'] = '1';
      if (o.origin !== null) headers['Origin'] = o.origin ?? this.srv.origin;
      if (o.referer) headers['Referer'] = o.referer;
    }
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const ck = this.cookieHeader();
    if (ck) headers['Cookie'] = ck;
    const res = await fetch(this.srv.url + path, {
      method,
      headers,
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      redirect: 'manual',
    });
    const setCookies = res.headers.getSetCookie();
    for (const sc of setCookies) {
      const [pair, ...attrs] = sc.split(';').map((s) => s.trim());
      const i = pair!.indexOf('=');
      const name = pair!.slice(0, i);
      const value = pair!.slice(i + 1);
      const expired = attrs.some((a) => /^expires=/i.test(a) && Date.parse(a.slice(8)) < Date.now()) || attrs.some((a) => /^max-age=0$/i.test(a));
      if (!value || expired) this.jar.delete(name);
      else this.jar.set(name, value);
    }
    const text = await res.text();
    let parsed: any = undefined;
    try {
      parsed = text ? JSON.parse(text) : undefined;
    } catch {
      parsed = text;
    }
    return { status: res.status, body: parsed, headers: res.headers, setCookies };
  }

  get = (p: string, o?: ReqOptions) => this.req('GET', p, undefined, o);
  post = (p: string, b?: unknown, o?: ReqOptions) => this.req('POST', p, b ?? {}, o);
  del = (p: string, b?: unknown, o?: ReqOptions) => this.req('DELETE', p, b ?? {}, o);

  async register(email: string, password = 'una-clave-larga-1', name?: string): Promise<Res> {
    return this.post('/api/auth/register', { email, password, ...(name ? { name } : {}) });
  }
  login(email: string, password = 'una-clave-larga-1', remember = true) {
    return this.post('/api/auth/login', { email, password, remember });
  }
}

// ---------- Buzón de archivos ----------

export interface MailFile {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export function mailsFor(srv: Server, to: string): MailFile[] {
  return readdirSync(srv.mailDir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(srv.mailDir, f), 'utf8')) as MailFile)
    .filter((m) => m.to === to);
}

/** Espera a que haya al menos `count` correos para `to` y devuelve el último. */
export async function waitMail(srv: Server, to: string, count = 1): Promise<MailFile> {
  for (let i = 0; i < 100; i++) {
    const m = mailsFor(srv, to);
    if (m.length >= count) return m[m.length - 1]!;
    await sleep(50);
  }
  throw new Error(`No llegó el correo ${count} para ${to}`);
}

export const tokenOf = (m: MailFile): string => /token=([a-f0-9]{64})/.exec(m.text)![1]!;

let seq = 0;
export const uniqueEmail = (p = 'u') => `${p}${Date.now().toString(36)}${seq++}@example.com`;

/** Abre la base SQLite de pruebas (node:sqlite) para inspeccionar o manipular el estado. */
export async function openDb(srv: Server) {
  const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
  const db = new DatabaseSync(srv.dbPath);
  db.exec('PRAGMA busy_timeout = 5000');
  return db;
}

/** Petición con node:http, para poder fijar la cabecera Host (fetch no lo permite). */
export function rawRequest(srv: Server, method: string, path: string, headers: Record<string, string>, body?: unknown): Promise<{ status: number; headers: Record<string, any>; body: string }> {
  return new Promise((resolveP, reject) => {
    const u = new URL(srv.url);
    const data = body === undefined ? undefined : JSON.stringify(body);
    const req = httpRequest(
      { host: u.hostname, port: u.port, method, path, headers: { ...headers, ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}) } },
      (res) => {
        let buf = '';
        res.on('data', (d) => (buf += d));
        res.on('end', () => resolveP({ status: res.statusCode!, headers: res.headers, body: buf }));
      },
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

/** Petición HTTP/1.1 escrita byte a byte por un socket: permite cabeceras con bytes que no son UTF-8. */
export function rawBytesRequest(srv: Server, method: string, path: string, headers: Record<string, string | Buffer>, body?: unknown): Promise<{ status: number; text: string }> {
  return new Promise((resolveP, reject) => {
    const u = new URL(srv.url);
    const data = body === undefined ? Buffer.alloc(0) : Buffer.from(JSON.stringify(body));
    const all: Record<string, string | Buffer> = { Host: u.host, Connection: 'close', ...headers };
    if (body !== undefined) Object.assign(all, { 'Content-Type': 'application/json', 'Content-Length': String(data.length) });
    const head = Buffer.concat([
      Buffer.from(`${method} ${path} HTTP/1.1\r\n`),
      ...Object.entries(all).map(([k, v]) => Buffer.concat([Buffer.from(`${k}: `), Buffer.isBuffer(v) ? v : Buffer.from(v), Buffer.from('\r\n')])),
      Buffer.from('\r\n'),
    ]);
    const sock = createConnection({ host: u.hostname, port: Number(u.port) }, () => {
      sock.end(Buffer.concat([head, data]));
    });
    let buf = '';
    sock.on('data', (d) => (buf += d.toString('latin1')));
    sock.on('end', () => resolveP({ status: Number(/^HTTP\/1\.\d (\d{3})/.exec(buf)?.[1] ?? 0), text: buf }));
    sock.on('error', reject);
  });
}
