// Prueba contra MariaDB real en Docker. Se salta si no hay docker (o no hay pdo_mysql en PHP).
// Ejecútala con: pnpm --filter @bc/api test -- mariadb
import { spawnSync } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registerDialectTests } from './dialect-flow';
import { API_DIR, PHP, freePort, phpAvailable, sleep, startServer, type Server } from './helpers';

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
});
