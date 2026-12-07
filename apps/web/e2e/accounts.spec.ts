import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { go } from './go';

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
