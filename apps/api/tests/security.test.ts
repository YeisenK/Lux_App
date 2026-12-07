// Auditoría de seguridad: cada prueba es la prueba de concepto de un hallazgo y fija su arreglo.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { API_DIR, Client, PHP, openDb, phpAvailable, rawBytesRequest, rawRequest, startServer, tokenOf, uniqueEmail, waitMail, type Server } from './helpers';

const PW = 'una-clave-larga-1';

describe.skipIf(!phpAvailable())('seguridad (auditoría)', () => {
  let srv: Server;
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(async () => {
    await srv?.stop();
  });

  // ---------- Fuerza bruta: carrera en el limitador ----------

  it('login: peticiones simultáneas no superan el límite por correo (sin carrera comprobar-y-luego-anotar)', async () => {
    const s = await startServer({ config: { rate_limits: { login_email: [3, 600] } } });
    try {
      const email = uniqueEmail('race');
      expect((await new Client(s).register(email)).status).toBe(201);
      const res = await Promise.all(Array.from({ length: 24 }, () => new Client(s).login(email, 'mala-clave-xx-1')));
      const statuses = res.map((r) => r.status);
      expect(statuses.filter((x) => x === 401).length).toBeLessThanOrEqual(3);
      expect(statuses.filter((x) => x === 429).length).toBeGreaterThanOrEqual(21);
      // Bloqueado incluso con la clave buena
      expect((await new Client(s).login(email)).status).toBe(429);
    } finally {
      await s.stop();
    }
  });

  it('contraseña actual: peticiones simultáneas no superan el límite por usuario', async () => {
    const s = await startServer({ config: { rate_limits: { password_user: [3, 600] } } });
    try {
      const c = new Client(s);
      expect((await c.register(uniqueEmail('racepw'))).status).toBe(201);
      const res = await Promise.all(Array.from({ length: 20 }, () => c.post('/api/account/password', { current: 'mala-clave-xx-1', password: 'otra-clave-buena-2' })));
      expect(res.filter((r) => r.status === 403).length).toBeLessThanOrEqual(3);
    } finally {
      await s.stop();
    }
  });

  // ---------- IP del cliente: proxies, X-Forwarded-For e IPv6 ----------

  const regFrom = (s: Server, headers: Record<string, string>) =>
    new Client(s).req('POST', '/api/auth/register', { email: uniqueEmail('ip'), password: PW }, { headers });

  it('X-Forwarded-For: se usa la IP que añadió el proxy (la de la derecha), no la que inventa el cliente', async () => {
    const s = await startServer({ config: { ip_header: 'HTTP_X_FORWARDED_FOR', trusted_proxies: ['127.0.0.0/8', '::1/128'], rate_limits: { register_ip: [1, 600] } } });
    try {
      expect((await regFrom(s, { 'X-Forwarded-For': '198.51.100.1, 203.0.113.9' })).status).toBe(201);
      // El atacante cambia la primera entrada en cada intento; el proxy siempre añade su IP real al final.
      expect((await regFrom(s, { 'X-Forwarded-For': '198.51.100.2, 203.0.113.9' })).status).toBe(429);
      // Otra IP real sí puede
      expect((await regFrom(s, { 'X-Forwarded-For': '203.0.113.10' })).status).toBe(201);
    } finally {
      await s.stop();
    }
  });

  it('IPv6: el límite se aplica al prefijo /64 (rotar direcciones dentro de la misma red no lo salta)', async () => {
    const s = await startServer({ config: { ip_header: 'HTTP_CF_CONNECTING_IP', trusted_proxies: ['127.0.0.0/8', '::1/128'], rate_limits: { register_ip: [1, 600] } } });
    try {
      expect((await regFrom(s, { 'CF-Connecting-IP': '2001:db8:1:2::1' })).status).toBe(201);
      expect((await regFrom(s, { 'CF-Connecting-IP': '2001:db8:1:2:ffff:1:2:3' })).status).toBe(429);
      expect((await regFrom(s, { 'CF-Connecting-IP': '2001:db8:1:3::1' })).status).toBe(201);
    } finally {
      await s.stop();
    }
  });

  it('ip_header sin trusted_proxies no se cree (configuración segura por defecto)', async () => {
    const s = await startServer({ config: { ip_header: 'HTTP_CF_CONNECTING_IP', rate_limits: { register_ip: [1, 600] } } });
    try {
      expect((await regFrom(s, { 'CF-Connecting-IP': '203.0.113.1' })).status).toBe(201);
      expect((await regFrom(s, { 'CF-Connecting-IP': '203.0.113.2' })).status).toBe(429);
    } finally {
      await s.stop();
    }
  });

  // ---------- DoS por colisiones de hash en json_decode ----------

  it('un objeto JSON con miles de claves se rechaza antes de decodificarlo (colisiones de hash de PHP)', async () => {
    const c = new Client(srv);
    await c.register(uniqueEmail('hash'));
    const data: Record<string, number> = {};
    for (let i = 0; i < 6000; i++) data[`k${i}`] = i;
    const r = await c.post('/api/sync', { changes: [{ table: 'local', key: 'big', data, updatedAt: Date.now(), deleted: false }] });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe('invalid_json');
    // Un objeto razonable sigue funcionando y vuelve idéntico (la bajada no re-decodifica el JSON guardado)
    const ok: Record<string, unknown> = { a: 1, b: [1, 2, { c: 'ñ' }], d: {}, e: [], f: 1.5, g: null, h: 'x"y\\z' };
    expect((await c.post('/api/sync', { changes: [{ table: 'local', key: 'ok', data: ok, updatedAt: Date.now(), deleted: false }] })).body.applied).toBe(1);
    const pulled = await c.get('/api/sync');
    expect(pulled.body.records.find((x: any) => x.key === 'ok').data).toEqual(ok);
  });

  // ---------- Pre-secuestro de cuenta ----------

  it('restablecer una cuenta nunca verificada borra los datos que subió quien la creó (pre-secuestro)', async () => {
    const victim = uniqueEmail('victima');
    const attacker = new Client(srv);
    expect((await attacker.register(victim, 'clave-del-atacante-1')).status).toBe(201);
    await attacker.post('/api/sync', { changes: [{ table: 'repositories', key: 'r1', data: { url: 'https://evil.example/pack' }, updatedAt: Date.now(), deleted: false }] });
    // La víctima no puede registrarse (409) y recupera la cuenta con su correo
    expect((await new Client(srv).register(victim)).status).toBe(409);
    await new Client(srv).post('/api/auth/forgot', { email: victim });
    const token = tokenOf(await waitMail(srv, victim, 2));
    expect((await new Client(srv).post('/api/auth/reset', { token, password: 'clave-de-la-victima-2' })).status).toBe(204);
    const v = new Client(srv);
    expect((await v.login(victim, 'clave-de-la-victima-2')).status).toBe(200);
    expect((await v.get('/api/sync')).body.records).toEqual([]);
    expect((await attacker.get('/api/auth/me')).status).toBe(401);
  });

  it('restablecer una cuenta ya verificada conserva sus datos', async () => {
    const email = uniqueEmail('verif');
    const c = new Client(srv);
    await c.register(email);
    await new Client(srv).post('/api/auth/verify', { token: tokenOf(await waitMail(srv, email)) });
    await c.post('/api/sync', { changes: [{ table: 'bookmarks', key: 'b1', data: { v: 1 }, updatedAt: Date.now(), deleted: false }] });
    await new Client(srv).post('/api/auth/forgot', { email });
    const token = tokenOf(await waitMail(srv, email, 2));
    expect((await new Client(srv).post('/api/auth/reset', { token, password: 'clave-nueva-3333' })).status).toBe(204);
    const d = new Client(srv);
    await d.login(email, 'clave-nueva-3333');
    expect((await d.get('/api/sync')).body.records).toHaveLength(1);
  });

  it('cambiar la contraseña invalida los enlaces de restablecimiento pendientes', async () => {
    const email = uniqueEmail('pend');
    const c = new Client(srv);
    await c.register(email);
    await new Client(srv).post('/api/auth/forgot', { email });
    const token = tokenOf(await waitMail(srv, email, 2));
    expect((await c.post('/api/account/password', { current: PW, password: 'otra-clave-buena-2' })).status).toBe(204);
    expect((await new Client(srv).post('/api/auth/reset', { token, password: 'clave-del-atacante-9' })).status).toBe(400);
  });

  // ---------- Validación de entradas ----------

  it('correo: rechaza partes locales entre comillas y dominios IP literales', async () => {
    for (const email of ['"a<b>"@example.com', 'a@[127.0.0.1]', 'a@[IPv6:::1]']) {
      const r = await new Client(srv).post('/api/auth/register', { email, password: PW });
      expect(r.status, email).toBe(422);
    }
  });

  it('nombre: se quitan los caracteres de control bidireccional', async () => {
    const r = await new Client(srv).register(uniqueEmail('bidi'), PW, 'Ana‮gnp.exe⁦x');
    expect(r.status).toBe(201);
    expect(r.body.user.name).toBe('Anagnp.exex');
  });

  it('correo de verificación: un nombre con enlaces o dominios no se incluye en el saludo', async () => {
    const email = uniqueEmail('phish');
    await new Client(srv).register(email, PW, 'Tu cuenta caduca, entra en evil.example');
    const m = await waitMail(srv, email);
    expect(m.text).not.toContain('evil.example');
    expect(m.html).not.toContain('evil.example');
    expect(m.text.startsWith('Hola:')).toBe(true);
    const ok = uniqueEmail('saludo');
    await new Client(srv).register(ok, PW, 'María José');
    expect((await waitMail(srv, ok)).text).toContain('Hola, María José:');
  });

  it('login: un correo con caracteres no ASCII se rechaza sin consultar (no hay alias Unicode del mismo usuario)', async () => {
    const email = uniqueEmail('uni');
    await new Client(srv).register(email);
    const wide = email.replace(/^u/, 'ｕ'); // «ｕ» de anchura completa
    const r = await new Client(srv).login(wide);
    expect(r.status).toBe(401);
    expect(r.body.error).toBe('invalid_credentials');
  });

  it('Content-Type: un cuerpo que no es application/json se rechaza (415)', async () => {
    const r = await fetch(`${srv.url}/api/auth/login`, {
      method: 'POST',
      headers: { 'X-Lux': '1', Origin: srv.origin, 'Content-Type': 'text/plain' },
      body: JSON.stringify({ email: 'a@example.com', password: PW }),
    });
    expect(r.status).toBe(415);
    expect((await r.json()).error).toBe('unsupported_media_type');
    // Sin cuerpo no hace falta Content-Type (p. ej. logout)
    const lo = await fetch(`${srv.url}/api/auth/logout`, { method: 'POST', headers: { 'X-Lux': '1', Origin: srv.origin } });
    expect(lo.status).toBe(204);
  });

  it('una cabecera User-Agent con bytes no UTF-8 no rompe el registro y se guarda saneada', async () => {
    const email = uniqueEmail('ua');
    const ua = Buffer.concat([Buffer.from('Mozilla'), Buffer.from([0xff, 0xfe, 0xc3]), Buffer.from('/5.0')]);
    const r = await rawBytesRequest(srv, 'POST', '/api/auth/register', { 'X-Lux': '1', Origin: srv.origin, 'User-Agent': ua }, { email, password: PW });
    expect(r.status).toBe(201);
    const db = await openDb(srv);
    const row = db.prepare('SELECT CAST(s.user_agent AS BLOB) AS ua FROM sessions s JOIN users u ON u.id = s.user_id WHERE u.email = ?').get(email) as { ua: Uint8Array };
    db.close();
    expect(Buffer.from(row.ua).toString('latin1')).toBe('Mozilla???/5.0');
  });

  // ---------- Cabeceras y CORS ----------

  it('las respuestas de la API llevan CSP restrictiva y CORS devuelve el origen normalizado', async () => {
    const r = await new Client(srv).get('/api/health');
    expect(r.headers.get('content-security-policy')).toBe("default-src 'none'; frame-ancestors 'none'");
    const o = await rawRequest(srv, 'GET', '/api/health', { Origin: srv.origin.toUpperCase().replace('HTTP', 'http') + '/ruta' });
    expect(o.headers['access-control-allow-origin']).toBe(srv.origin);
  });

  // ---------- install.php ----------

  it('install.php: los intentos con token erróneo se limitan por IP (429), incluso si después aciertas', async () => {
    const s = await startServer({ config: { rate_limits: { setup_ip: [3, 600] } } });
    try {
      for (let i = 0; i < 3; i++) expect((await rawRequest(s, 'GET', '/api/install.php?token=malo' + i, {})).status).toBe(403);
      expect((await rawRequest(s, 'GET', '/api/install.php?token=malo', {})).status).toBe(429);
      expect((await rawRequest(s, 'GET', `/api/install.php?token=${s.config.setup_token}`, {})).status).toBe(429);
    } finally {
      await s.stop();
    }
  });

  // ---------- Registro (log) ----------

  it('el log no admite saltos de línea inyectados (no se pueden falsificar entradas)', () => {
    const dir = srv.dir;
    const code = `require '${API_DIR}/src/App.php'; spl_autoload_register(fn($c) => require '${API_DIR}/src/' . substr($c, 4) . '.php');
      Lux\\Config::set(['log_file' => '${dir}/inj.log']);
      Lux\\Log::error("Error en POST /x\\n[2026-01-01T00:00:00+00:00] entrada falsa", new RuntimeException("a\\r\\nb"));`;
    const r = spawnSync(PHP, ['-r', code], { encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
    const log = readFileSync(join(dir, 'inj.log'), 'utf8');
    expect(log.trimEnd().split('\n')).toHaveLength(1);
  });

  // ---------- Despliegue: ficheros no públicos ----------

  it('api/.htaccess bloquea src/, migrations/ y cualquier .php que no sea index.php o install.php también con mod_rewrite', () => {
    const ht = readFileSync(join(API_DIR, 'public/.htaccess'), 'utf8');
    expect(ht).toContain('RewriteRule ^(?:src|migrations|var)(?:/|$) - [R=404,L]');
    expect(ht).toContain('RewriteCond %{REQUEST_URI} !(?:^|/)(?:index|install)\\.php$');
    // Las reglas de bloqueo van antes del front controller
    expect(ht.indexOf('R=404')).toBeLessThan(ht.indexOf('RewriteRule ^ index.php'));
    // HSTS de la API sin includeSubDomains (vive en una subcarpeta de un dominio con otros sitios)
    expect(ht).not.toMatch(/Strict-Transport-Security "[^"]*includeSubDomains/);
  });

  it('el paquete de Hostinger deniega src/ y migrations/ y no incluye config ni pruebas', () => {
    const out = join(srv.dir, 'bundle');
    const r = spawnSync(process.execPath, [join(API_DIR, 'scripts/bundle.mjs')], { encoding: 'utf8', env: { ...process.env, LUX_BUNDLE_OUT: out } });
    expect(r.status, r.stderr).toBe(0);
    for (const d of ['src', 'migrations']) expect(readFileSync(join(out, 'api', d, '.htaccess'), 'utf8')).toContain('Require all denied');
    expect(() => readFileSync(join(out, 'api', 'config.local.php'))).toThrow();
    expect(() => readFileSync(join(out, 'api', 'router-dev.php'))).toThrow();
    expect(() => readFileSync(join(out, 'api', 'config.dev.php'))).toThrow();
  });
});
