import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { at, go } from './go';

/**
 * e2e de cuentas y sincronización. Necesitan la API real:
 *   1. API:  pnpm --filter @bc/api dev            (127.0.0.1:8787; con buzón de archivos para el correo)
 *   2. Web:  NEXT_PUBLIC_ACCOUNTS=required pnpm build
 *            API_PROXY=http://127.0.0.1:8787 PORT=46xx node scripts/serve-out.mjs
 *   3.       E2E_API=1 E2E_BASE_URL=http://localhost:46xx E2E_MAILDIR=<directorio de correos de la API> \
 *            npx playwright test -c playwright.accounts.config.ts
 * En subcarpeta: compila con NEXT_PUBLIC_BASE_PATH=/lux, sirve con BASE_PATH=/lux y añade E2E_BASE_PATH=/lux.
 * Sin `E2E_API` se saltan (las e2e estáticas normales compilan en modo `off`).
 */
test.skip(!process.env.E2E_API, 'Define E2E_API (y sirve la web con NEXT_PUBLIC_ACCOUNTS=required y API_PROXY) para ejecutar estas pruebas.');
test.describe.configure({ mode: 'serial' });

const PASSWORD = 'Contraseña-segura-1';
const uniq = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const mail = (tag: string) => `e2e-${tag}-${uniq()}@example.com`;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bc.onboarding.v1', 'true'));
});

async function register(page: Page, email: string, password = PASSWORD) {
  await go(page, '/registro/');
  await page.getByLabel('Correo', { exact: true }).fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByLabel('Repite la contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByTestId('registro-ok')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByTestId('home-grid')).toBeVisible();
}

async function login(page: Page, email: string, password = PASSWORD) {
  await go(page, '/entrar/');
  await page.getByLabel('Correo', { exact: true }).fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByTestId('home-grid')).toBeVisible();
}

async function logout(page: Page) {
  await go(page, '/cuenta/');
  await page.getByTestId('logout').click();
  await expect(page).toHaveURL(/\/entrar\//);
}

/** Escritura y lectura directas en IndexedDB (sin los hooks de Dexie): el motor lo detecta en el siguiente ciclo. */
async function idbPut(page: Page, store: string, value: unknown) {
  await page.evaluate(
    ([s, v]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('bc-local');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(s as string, 'readwrite');
          tx.objectStore(s as string).put(v);
          tx.oncomplete = () => { open.result.close(); resolve(); };
          tx.onerror = () => reject(tx.error);
        };
      }),
    [store, value] as const,
  );
}
async function idbAll(page: Page, store: string): Promise<Record<string, unknown>[]> {
  return page.evaluate(
    (s) =>
      new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const open = indexedDB.open('bc-local');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const req = open.result.transaction(s, 'readonly').objectStore(s).getAll();
          req.onsuccess = () => { open.result.close(); resolve(req.result as Record<string, unknown>[]); };
          req.onerror = () => reject(req.error);
        };
      }),
    store,
  );
}

async function syncNow(page: Page) {
  await go(page, '/cuenta/');
  const btn = page.getByRole('button', { name: /Sincronizar ahora/ });
  await expect(btn).toBeEnabled();
  await btn.click();
  await expect(page.getByTestId('sync-status')).toContainText(/Sincronizado/);
}

async function newDevice(browser: Browser) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('bc.onboarding.v1', 'true'));
  return { ctx, page };
}

test('registro → recargar → sigue dentro', async ({ page }) => {
  await register(page, mail('reg'));
  await page.reload();
  await expect(page).not.toHaveURL(/\/entrar\//);
  await expect(page.getByTestId('home-grid')).toBeVisible();
  await go(page, '/cuenta/');
  await expect(page.getByTestId('verified-state')).toContainText('sin verificar');
});

test('cerrar sesión → ruta privada → /entrar/', async ({ page }) => {
  await register(page, mail('out'));
  await logout(page);
  await go(page, '/diario/');
  await expect(page).toHaveURL(/\/entrar\/\?next=/);
  // Las rutas públicas siguen abiertas.
  await go(page, '/fuentes/');
  await expect(page).toHaveURL(/\/fuentes\//);
});

test('registro: si las contraseñas no coinciden no se crea la cuenta', async ({ page }) => {
  await go(page, '/registro/');
  await page.getByLabel('Correo', { exact: true }).fill(mail('norepite'));
  await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Repite la contraseña', { exact: true }).fill(PASSWORD + 'x');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByText('Las contraseñas no coinciden.')).toBeVisible();
  await expect(page.getByTestId('registro-ok')).toHaveCount(0);
});

test('visitante: usa la app sin cuenta y luego puede entrar', async ({ page }) => {
  await go(page, '/diario/');
  await expect(page).toHaveURL(/\/entrar\//);
  await page.getByRole('button', { name: 'Continuar como visitante' }).click();
  // Vuelve a donde iba, con la app completa y sin pasar por Entrar.
  await expect(page).toHaveURL(/\/diario\//);
  await go(page, '/');
  await expect(page.getByTestId('home-grid')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('home-grid')).toBeVisible();
  await expect(page).not.toHaveURL(/\/entrar\//);
  // Puede crear una cuenta (con su aviso de verificación); al cerrar sesión deja de ser visitante y vuelve a Entrar.
  await register(page, mail('visita'));
  await logout(page);
  expect(await page.evaluate(() => localStorage.getItem('bc.guest.v1'))).toBeNull();
  await go(page, '/diario/');
  await expect(page).toHaveURL(/\/entrar\//);
});

test('credenciales incorrectas muestran un error claro', async ({ page }) => {
  await go(page, '/entrar/');
  await page.getByLabel('Correo', { exact: true }).fill(mail('nadie'));
  await page.getByLabel('Contraseña', { exact: true }).fill('no-es-esta-1');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/entrar\//);
});

test('A guarda una favorita y B no la ve; A en otro dispositivo sí', async ({ page, browser }) => {
  const emailA = mail('a');
  const key = `saint:e2e-${uniq()}`;
  await register(page, emailA);
  await idbPut(page, 'luxFavorites', { key, title: 'Favorita de A', savedAt: new Date().toISOString() });
  await syncNow(page);

  // B, otra cuenta en otro contexto: no ve nada de A.
  const b = await newDevice(browser);
  await register(b.page, mail('b'));
  await syncNow(b.page);
  expect((await idbAll(b.page, 'luxFavorites')).map((f) => f.key)).not.toContain(key);
  await b.ctx.close();

  // A en un segundo contexto («otro dispositivo»): la recibe.
  const a2 = await newDevice(browser);
  await login(a2.page, emailA);
  await expect.poll(async () => (await idbAll(a2.page, 'luxFavorites')).map((f) => f.key), { timeout: 20_000 }).toContain(key);
  await a2.ctx.close();
});

test('cerrar sesión borra lo personal del dispositivo y entrar de nuevo lo recupera de la cuenta', async ({ page }) => {
  const email = mail('limpio');
  const key = `saint:e2e-${uniq()}`;
  await register(page, email);
  await idbPut(page, 'luxFavorites', { key, title: 'Para recuperar', savedAt: new Date().toISOString() });
  await syncNow(page);
  await logout(page);
  await login(page, email);
  await expect.poll(async () => (await idbAll(page, 'luxFavorites')).map((f) => f.key), { timeout: 20_000 }).toContain(key);
});

test('recuperar la contraseña con el enlace del correo', async ({ page }) => {
  const maildir = process.env.E2E_MAILDIR;
  test.skip(!maildir, 'Define E2E_MAILDIR (directorio de correos de la API).');
  const email = mail('rec');
  await register(page, email);
  await logout(page);

  const before = Date.now() - 1000;
  await go(page, '/recuperar/');
  await page.getByLabel('Correo', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Enviar enlace' }).click();
  await expect(page.getByTestId('recuperar-ok')).toContainText('Si existe una cuenta');

  let link: string | null = null;
  await expect.poll(async () => (link = await findResetLink(maildir!, email, before)), { timeout: 15_000 }).not.toBeNull();
  const url = new URL(link!);
  await go(page, `/restablecer/${url.search}`);
  const nueva = 'Otra-contraseña-2';
  await page.getByLabel('Nueva contraseña', { exact: true }).fill(nueva);
  await page.getByLabel('Repite la contraseña', { exact: true }).fill(nueva);
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click();
  await expect(page).toHaveURL(/\/entrar\//);
  await expect(page.getByTestId('entrar-reset-ok')).toBeVisible();
  await login(page, email, nueva);
});

// ---------- Contraseña temporal: cambio obligatorio ----------

/** Pone una contraseña temporal como lo haría el administrador (install.php con el setup_token, a través del proxy /api). */
async function setTemporaryPassword(page: Page, email: string, password: string) {
  const r = await page.request.post(at('/api/install.php'), {
    headers: { 'X-Setup-Token': process.env.E2E_SETUP_TOKEN!, 'Content-Type': 'application/json' },
    data: { action: 'set-temporary-password', email, password, verify: true },
  });
  expect(r.status(), await r.text()).toBe(200);
}

async function loginTemp(page: Page, email: string, password: string) {
  await go(page, '/entrar/');
  await page.getByLabel('Correo', { exact: true }).fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  // Con la precarga de contenido activa (compilación de producción), la página puede estar instalando paquetes.
  await expect(page.getByTestId('force-password-change')).toBeVisible({ timeout: 15_000 });
}

test('contraseña temporal: pantalla obligatoria que no se puede saltar; al cambiarla entra', async ({ page, browser }) => {
  test.skip(!process.env.E2E_SETUP_TOKEN, 'Define E2E_SETUP_TOKEN (el setup_token de la API de pruebas).');
  const email = mail('temp');
  await register(page, email);
  await setTemporaryPassword(page, email, 'Temporal-segura-7');
  // La sesión anterior se cerró: al recargar, a Entrar.
  await page.reload();
  await expect(page).toHaveURL(/\/entrar\//);

  await loginTemp(page, email, 'Temporal-segura-7');
  await expect(page.getByRole('heading', { name: 'Cambia tu contraseña' })).toBeVisible();
  // En cualquier ruta sigue ahí, sin la app detrás.
  await go(page, '/diario/');
  await expect(page.getByTestId('force-password-change')).toBeVisible();
  await expect(page.getByTestId('home-grid')).toHaveCount(0);

  const nueva = 'Mi-clave-propia-3';
  await page.getByLabel('Contraseña actual', { exact: true }).fill('Temporal-segura-7');
  await page.getByLabel('Nueva contraseña', { exact: true }).fill(nueva);
  await page.getByLabel('Repite la nueva contraseña', { exact: true }).fill(nueva);
  await page.getByRole('button', { name: 'Cambiar contraseña y entrar' }).click();
  await expect(page.getByTestId('force-password-change')).toHaveCount(0);
  await go(page, '/');
  await expect(page.getByTestId('home-grid')).toBeVisible();

  const d2 = await newDevice(browser);
  await login(d2.page, email, nueva);
  await d2.ctx.close();
});

test('contraseña temporal: desde la pantalla obligatoria solo se puede cerrar sesión', async ({ page }) => {
  test.skip(!process.env.E2E_SETUP_TOKEN, 'Define E2E_SETUP_TOKEN (el setup_token de la API de pruebas).');
  const email = mail('temp2');
  await register(page, email);
  await setTemporaryPassword(page, email, 'Temporal-segura-8');
  await loginTemp(page, email, 'Temporal-segura-8');
  await page.getByTestId('force-password-logout').click();
  await expect(page).toHaveURL(/\/entrar\//);
  await go(page, '/diario/');
  await expect(page).toHaveURL(/\/entrar\/\?next=/);
});

// ---------- App nativa simulada (Capacitor): token Bearer contra la API, sin cookies ----------
// La misma web se sirve también en E2E_NATIVE_BASE_URL (otro origen, p. ej. http://127.0.0.1:46xx), compilada con
// NEXT_PUBLIC_NATIVE_API_BASE apuntando directamente a la API (E2E_NATIVE_API_BASE), y la API tiene ese origen en
// `native_origins`. `window.CapacitorCustomPlatform` hace que Capacitor se crea nativo (plugins con su implementación web).

async function nativeDevice(browser: Browser) {
  const ctx = await browser.newContext({ baseURL: process.env.E2E_NATIVE_BASE_URL });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    localStorage.setItem('bc.onboarding.v1', 'true');
    (window as unknown as { CapacitorCustomPlatform: unknown }).CapacitorCustomPlatform = { name: 'e2e', plugins: {} };
  });
  return { ctx, page };
}

test('app nativa: funciona sin cuenta, entra con Bearer (sin cookies), sincroniza con la web y cierra sesión', async ({ page, browser }) => {
  test.skip(!process.env.E2E_NATIVE_BASE_URL || !process.env.E2E_NATIVE_API_BASE, 'Define E2E_NATIVE_BASE_URL y E2E_NATIVE_API_BASE (ver el comentario de arriba).');
  const email = mail('nat');
  await register(page, email);

  const n = await nativeDevice(browser);
  // Sin cuenta: la app funciona (modo optional, aunque la compilación sea «required») y ofrece entrar para sincronizar.
  await go(n.page, '/');
  await expect(n.page.getByTestId('home-grid')).toBeVisible();
  await expect(n.page).not.toHaveURL(/\/entrar\//);
  await go(n.page, '/mas/');
  await expect(n.page.getByTestId('account-card')).toContainText('Inicia sesión para sincronizar');
  await go(n.page, '/ajustes/');
  await expect(n.page.getByTestId('settings-account')).toContainText('Iniciar sesión para sincronizar');

  const apiCalls: { url: string; method: string; auth: string | null; cookie: string | null }[] = [];
  n.page.on('request', (r) => {
    if (r.url().startsWith(process.env.E2E_NATIVE_API_BASE!)) apiCalls.push({ url: r.url(), method: r.method(), auth: r.headers()['authorization'] ?? null, cookie: r.headers()['cookie'] ?? null });
  });
  await n.page.getByTestId('settings-account').click();
  await expect(n.page).toHaveURL(/\/entrar\//);
  await n.page.getByLabel('Correo', { exact: true }).fill(email);
  await n.page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
  await n.page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(n.page).not.toHaveURL(/\/entrar\//);
  // El teléfono ya tenía datos locales (rutinas predeterminadas): la hoja de «primera vez», igual que en la web.
  const choice = n.page.getByTestId('sync-choice');
  await expect(choice).toBeVisible();
  await choice.getByRole('button').first().click();
  await expect(choice).toHaveCount(0);

  // Datos: la favorita del «teléfono» llega a la web.
  const key = `saint:e2e-${uniq()}`;
  await idbPut(n.page, 'luxFavorites', { key, title: 'Desde el teléfono', savedAt: new Date().toISOString() });
  await syncNow(n.page);
  await syncNow(page);
  expect((await idbAll(page, 'luxFavorites')).map((f) => f.key)).toContain(key);

  // Ni una cookie: todo va por Bearer, directamente a la API (otro origen).
  expect((await n.ctx.cookies()).filter((c) => c.name === 'lux_session')).toEqual([]);
  const authed = apiCalls.filter((c) => /\/auth\/me|\/sync/.test(c.url) && c.method !== 'OPTIONS');
  expect(authed.length).toBeGreaterThan(0);
  for (const c of authed) {
    expect(c.auth).toMatch(/^Bearer [a-f0-9]{64}$/);
    expect(c.cookie).toBeNull();
  }

  // La sesión sobrevive a reiniciar la app (el token está guardado).
  await n.page.reload();
  await go(n.page, '/cuenta/');
  await expect(n.page.getByText(email).first()).toBeVisible();

  // Cerrar sesión: el token deja de valer en el servidor y la app sigue funcionando sin cuenta.
  const token = authed[authed.length - 1]!.auth!;
  await n.page.getByTestId('logout').click();
  await expect(n.page).toHaveURL(/\/entrar\//);
  const after = await n.page.request.get(`${process.env.E2E_NATIVE_API_BASE}/auth/me`, { headers: { Authorization: token } });
  expect(after.status()).toBe(401);
  await go(n.page, '/');
  await expect(n.page.getByTestId('home-grid')).toBeVisible();
  await n.ctx.close();
});

/** Busca el correo más reciente para `email` creado después de `since` y devuelve el enlace de `/restablecer/?token=…`. */
async function findResetLink(dir: string, email: string, since: number): Promise<string | null> {
  const files = await readdir(dir).catch(() => [] as string[]);
  const items = await Promise.all(files.map(async (f) => ({ f, t: (await stat(path.join(dir, f))).mtimeMs })));
  for (const { f, t } of items.sort((a, b) => b.t - a.t)) {
    if (t < since) continue;
    const text = (await readFile(path.join(dir, f), 'utf8')).replace(/=\r?\n/g, '').replace(/=3D/g, '=');
    if (!text.includes(email)) continue;
    const m = /https?:\/\/[^\s"'<>]*restablecer\/?\?token=[A-Za-z0-9_\-%.]+/.exec(text);
    if (m) return m[0];
  }
  return null;
}
