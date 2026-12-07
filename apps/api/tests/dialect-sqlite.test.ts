import { afterAll, beforeAll, describe } from 'vitest';
import { registerDialectTests } from './dialect-flow';
import { phpAvailable, startServer, type Server } from './helpers';

describe.skipIf(!phpAvailable())('recorrido completo (SQLite)', () => {
  let srv: Server;
  beforeAll(async () => {
    srv = await startServer({
      config: { quota_bytes: 500_000, rate_limits: { login_email: [8, 900] } },
    });
  });
  afterAll(async () => {
    await srv?.stop();
  });
  registerDialectTests(() => srv);
});
