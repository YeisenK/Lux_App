// Prueba contra MariaDB real en Docker. Se salta si no hay docker (o no hay pdo_mysql en PHP).
// Ejecútala con: pnpm --filter @bc/api test -- mariadb
import { spawnSync } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registerDialectTests } from './dialect-flow';
import { API_DIR, Client, PHP, freePort, phpAvailable, rawBytesRequest, sleep, startServer, uniqueEmail, type Server } from './helpers';

const dockerOk = (() => {
  const r = spawnSync('docker', ['info'], { encoding: 'utf8', timeout: 15000 });
  return r.status === 0;
})();
const enabled = dockerOk && phpAvailable('pdo_mysql') && process.env.LUX_SKIP_MARIADB !== '1';
if (!enabled) console.warn('[@bc/api] Se salta la prueba de MariaDB (sin docker o sin pdo_mysql).');

describe.skipIf(!enabled)('MariaDB (docker)', () => {
  const name = `lux-api-test-${process.pid}`;
  const image = process.env.LUX_MARIADB_IMAGE || 'mariadb:11';
  let srv: Server;

  beforeAll(async () => {
    const port = await freePort();
    const run = spawnSync(
      'docker',
      ['run', '-d', '--rm', '--name', name, '-p', `127.0.0.1:${port}:3306`, '-e', 'MARIADB_ROOT_PASSWORD=lux-test', '-e', 'MARIADB_DATABASE=lux', image],
      { encoding: 'utf8', timeout: 300_000 },
    );
    if (run.status !== 0) throw new Error(`docker run falló: ${run.stderr}`);
    let ready = false;
    for (let i = 0; i < 120 && !ready; i++) {
      const r = spawnSync('docker', ['exec', name, 'mariadb', '-uroot', '-plux-test', '-e', 'SELECT 1'], { encoding: 'utf8' });
      ready = r.status === 0;
      if (!ready) await sleep(1000);
    }
    if (!ready) throw new Error('MariaDB no arrancó');
    srv = await startServer({
      config: {
        db: { driver: 'mysql', host: '127.0.0.1', port, name: 'lux', user: 'root', pass: 'lux-test' },
        quota_bytes: 500_000,
        rate_limits: { login_email: [8, 900] },
      },
    });
  }, 400_000);

  afterAll(async () => {
    await srv?.stop();
    spawnSync('docker', ['rm', '-f', name], { encoding: 'utf8' });
  });

  it('las migraciones son idempotentes en MySQL/MariaDB', () => {
    const env = { ...process.env, LUX_CONFIG: srv.configPath };
    const again = spawnSync(PHP, ['migrate.php'], { cwd: API_DIR, env, encoding: 'utf8' });
    expect(again.status).toBe(0);
    expect(again.stdout).toContain('al día');
    expect(again.stdout).toContain('[mysql]');
  });

  registerDialectTests(() => srv);

  // ---------- Hallazgos propios de MySQL/MariaDB (auditoría de seguridad) ----------

  it('el correo no tiene alias Unicode: «ｕ…» de anchura completa no entra en la cuenta de «u…» (ni salta el límite por correo)', async () => {
    const email = uniqueEmail('u');
    expect((await new Client(srv).register(email)).status).toBe(201);
    const wide = email.replace(/^u/, '\uFF55');
    expect((await new Client(srv).login(wide)).status).toBe(401);
    // Incluso si llegara a la consulta, la columna compara en binario
    const sharp = uniqueEmail('strasse');
    expect((await new Client(srv).register(sharp)).status).toBe(201);
    expect((await new Client(srv).login(sharp.replace('ss', '\u00DF'))).status).toBe(401);
  });

  it('claves de sincronización exactas: «a» y «a » son registros distintos (sin relleno de espacios)', async () => {
    const c = new Client(srv);
    await c.register(uniqueEmail('pad'));
    const now = Date.now();
    const r = await c.post('/api/sync', { changes: [
      { table: 'local', key: 'a', data: { v: 1 }, updatedAt: now, deleted: false },
      { table: 'local', key: 'a ', data: { v: 2 }, updatedAt: now + 1, deleted: false },
    ] });
    expect(r.status).toBe(200);
    expect(r.body.applied).toBe(2);
    const got = (await c.get('/api/sync')).body.records.map((x: any) => [x.key, x.data.v]).sort((p: any, q: any) => (p[0] < q[0] ? -1 : 1));
    expect(got).toEqual([['a', 1], ['a ', 2]]);
  });

  it('un User-Agent con bytes no UTF-8 no provoca un 500 al guardar la sesión (modo estricto)', async () => {
    const ua = Buffer.concat([Buffer.from('Mozilla'), Buffer.from([0xff, 0xfe, 0xc3]), Buffer.from('/5.0')]);
    const r = await rawBytesRequest(srv, 'POST', '/api/auth/register', { 'X-Lux': '1', Origin: srv.origin, 'User-Agent': ua }, { email: uniqueEmail('ua'), password: 'una-clave-larga-1' });
    expect(r.status).toBe(201);
  });

  it('la conexión usa modo estricto y utf8mb4', () => {
    const env = { ...process.env, LUX_CONFIG: srv.configPath };
    const code = `require 'src/App.php'; Lux\\App::boot(getcwd()); $r = Lux\\Db::one('SELECT @@SESSION.sql_mode AS m, @@character_set_connection AS c'); echo json_encode($r);`;
    const out = spawnSync(PHP, ['-r', code], { cwd: API_DIR, env, encoding: 'utf8' });
    expect(out.status, out.stderr).toBe(0);
    const r = JSON.parse(out.stdout);
    expect(r.m).toContain('STRICT_ALL_TABLES');
    expect(r.c).toBe('utf8mb4');
  });
});
