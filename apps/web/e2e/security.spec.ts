import { expect, test, type Page } from '@playwright/test';
import JSZip from 'jszip';
import { makeEpub } from '../src/lib/library/fixtures';

/**
 * Seguridad sobre el export estático. Para que valga como prueba de la CSP de producción, sírvelo con ella:
 *   CSP_FILE=../api/hostinger/root.htaccess PORT=4403 node scripts/serve-out.mjs   (o el Apache de prueba)
 * Ninguna llamada sale a internet: la API se simula y los dominios «malos» se registran.
 * El EPUB hostil no depende de la CSP del servidor (cada capítulo lleva la suya, ver lib/library/epubCsp.ts), así
 * que pasa también en CI, que sirve sin cabeceras. Las pruebas de cuentas (tokens, next, sync) necesitan una
 * compilación con NEXT_PUBLIC_ACCOUNTS=optional y E2E_ACCOUNTS=1; en CI (cuentas apagadas) se saltan.
 */
const needsAccounts = () => test.skip(process.env.E2E_ACCOUNTS !== '1', 'Necesita una compilación con cuentas (NEXT_PUBLIC_ACCOUNTS=optional o required) y E2E_ACCOUNTS=1.');
const user = { id: 1, email: 'prueba@example.com', name: 'Prueba', verified: true, createdAt: '2026-01-01T00:00:00Z' };
const evilRequests: string[] = [];

async function setup(page: Page, syncRecords: unknown[] = []) {
  await page.addInitScript(() => localStorage.setItem('bc.onboarding.v1', 'true'));
  evilRequests.length = 0;
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    if (/evil\.example/.test(r.request().url())) evilRequests.push(r.request().url());
    return r.abort();
  });
  await page.route('**/api/**', (r) => {
    const u = new URL(r.request().url());
    const json = (b: unknown) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname.endsWith('/auth/me')) return json({ user });
    if (u.pathname.endsWith('/sync')) return r.request().method() === 'GET' ? json({ records: syncRecords, rev: 1, more: false }) : json({ rev: 1, applied: 0, rejected: [] });
    return json({});
  });
}

async function hostileEpub(): Promise<Buffer> {
  const base = await makeEpub({ title: 'Libro hostil' });
  const zip = await JSZip.loadAsync(base);
  const evil = [
    '<img src="https://evil.example/pixel.png" onerror="window.parent.__pwn=1" alt="x"/>',
    '<script>window.parent.__pwn=2; window.top.__pwn=2;</script>',
    '<a href="javascript:window.parent.__pwn=3" id="js">enlace</a>',
    '<p style="background:url(https://evil.example/bg.png)" onclick="window.parent.__pwn=4">TEXTO-SEGURO</p>',
  ].join('');
  zip.file('OEBPS/ch1.xhtml', `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Uno</title><link rel="stylesheet" href="https://evil.example/c.css"/></head><body><h1>Capítulo uno</h1>${evil}</body></html>`);
  return Buffer.from(await zip.generateAsync({ type: 'uint8array' }));
}

test('EPUB hostil: no ejecuta scripts ni pide recursos externos', async ({ page }) => {
  await setup(page);
  const dialogs: string[] = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); void d.dismiss(); });
  await page.goto('/biblioteca/');
  await page.getByTestId('import-input').setInputFiles({ name: 'hostil.epub', mimeType: 'application/epub+zip', buffer: await hostileEpub() });
  await page.getByRole('button', { name: 'Guardar y abrir' }).click();
  await expect(page).toHaveURL(/\/libro\/\?id=user/);
  await expect(page.frameLocator('iframe').getByText('TEXTO-SEGURO')).toBeVisible({ timeout: 20_000 });
  await page.frameLocator('iframe').locator('#js').click({ timeout: 3000 }).catch(() => undefined);
  await page.frameLocator('iframe').getByText('TEXTO-SEGURO').click().catch(() => undefined);
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => (window as unknown as { __pwn?: number }).__pwn)).toBeUndefined();
  expect(dialogs).toEqual([]);
  expect(evilRequests).toEqual([]);
  // El iframe del libro va en «sandbox» sin allow-scripts.
  const sandbox = await page.locator('iframe').first().getAttribute('sandbox');
  expect(sandbox ?? '').not.toContain('allow-scripts');
});

test('HTML importado hostil se convierte en texto inerte', async ({ page }) => {
  await setup(page);
  await page.goto('/biblioteca/');
  const html = '<html><head><title>Hostil</title></head><body><h1>Título</h1><p>Hola <img src="https://evil.example/x.png" onerror="window.__pwn=1"> mundo</p><script>window.__pwn=2</script><a href="javascript:window.__pwn=3">pulsa</a><iframe src="https://evil.example/f"></iframe></body></html>';
  await page.getByTestId('import-input').setInputFiles({ name: 'hostil.html', mimeType: 'text/html', buffer: Buffer.from(html) });
  await page.getByRole('button', { name: 'Guardar y abrir' }).click();
  await expect(page).toHaveURL(/\/libro\/\?id=user/);
  await expect(page.getByText('Hola')).toBeVisible();
  await page.getByText('pulsa').click().catch(() => undefined);
  expect(await page.evaluate(() => (window as unknown as { __pwn?: number }).__pwn)).toBeUndefined();
  expect(await page.locator('script', { hasText: '__pwn' }).count()).toBe(0);
  expect(await page.locator('a[href^="javascript:" i]').count()).toBe(0);
  expect(evilRequests).toEqual([]);
});

test('el token de /restablecer y /verificar sale de la URL y del historial', async ({ page }) => {
  needsAccounts();
  await setup(page);
  await page.goto('/restablecer/?token=SECRETO123&otro=1');
  await expect(page.getByRole('heading', { name: 'Nueva contraseña' })).toBeVisible();
  await expect.poll(() => page.url()).not.toContain('SECRETO123');
  expect(page.url()).toContain('otro=1');
  expect(await page.evaluate(() => document.referrer)).not.toContain('SECRETO123');
  // el formulario sigue funcionando (el token vive en memoria)
  await expect(page.getByLabel('Nueva contraseña').first()).toBeVisible();
  const meta = await page.locator('meta[name="referrer"]').getAttribute('content');
  expect(meta).toBe('no-referrer');

  await page.route('**/api/auth/verify', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user }) }));
  await page.goto('/verificar/?token=OTRO456');
  await expect.poll(() => page.url()).not.toContain('OTRO456');
});

test('next no permite redirecciones abiertas', async ({ page, baseURL }) => {
  needsAccounts();
  await setup(page);
  for (const next of ['//evil.example/x', '/\\evil.example', 'https://evil.example', '/%09/evil.example', '/%2F/evil.example']) {
    await page.goto('/entrar/?next=' + encodeURIComponent(next));
    await page.waitForLoadState('networkidle');
    expect(new URL(page.url()).hostname, next).toBe(new URL(baseURL!).hostname);
  }
  expect(evilRequests).toEqual([]);
});

test('sync hostil: no contamina prototipos ni escribe tablas ajenas', async ({ page }) => {
  needsAccounts();
  const poison = JSON.parse('{"id":"bm1","version":null,"book":"Gen","chapter":1,"verse":1,"label":"x","createdAt":"2026-01-01T00:00:00.000Z","__proto__":{"polluted":"si"},"constructor":{"prototype":{"polluted2":"si"}}}');
  await setup(page, [
    { table: 'bookmarks', key: 'bm1', data: poison, updatedAt: Date.now(), deleted: false, rev: 1 },
    { table: 'installedPacks', key: 'x', data: { id: 'x' }, updatedAt: Date.now(), deleted: false, rev: 2 },
    { table: 'repositories', key: 'http://evil.example/c.json', data: { url: 'http://evil.example/c.json', name: 'Malo', addedAt: 'x', builtin: false }, updatedAt: Date.now(), deleted: false, rev: 3 },
  ]);
  await page.goto('/cuenta/');
  await expect(page.getByRole('heading', { name: 'Cuenta' })).toBeVisible();
  const dbState = () => page.evaluate(() => new Promise<{ bookmarks: number; installed: number; repos: string[] }>((res) => {
    const r = indexedDB.open('bc-local');
    r.onsuccess = () => {
      const db = r.result;
      const count = (s: string) => new Promise<number>((ok) => { const q = db.transaction(s).objectStore(s).count(); q.onsuccess = () => ok(q.result); });
      const repos = new Promise<string[]>((ok) => { const q = db.transaction('repositories').objectStore('repositories').getAllKeys(); q.onsuccess = () => ok(q.result as string[]); });
      void Promise.all([count('bookmarks'), count('installedPacks'), repos]).then(([b, i, rp]) => res({ bookmarks: b, installed: i, repos: rp }));
    };
  }));
  await expect.poll(async () => (await dbState()).bookmarks, { timeout: 15_000 }).toBe(1);
  const s = await dbState();
  expect(s.repos.some((u) => u.includes('evil.example'))).toBe(false);
  expect(await page.evaluate(() => ({} as Record<string, unknown>).polluted ?? ({} as Record<string, unknown>).polluted2 ?? null)).toBeNull();
});

test('PDF: el visor (worker y capa de texto) funciona bajo la CSP', async ({ page }) => {
  const { makePdf } = await import('../src/lib/library/fixtures');
  await setup(page);
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => ((window as unknown as { __v: string[] }).__v ??= []).push(e.violatedDirective + ' ' + e.blockedURI)));
  await page.goto('/biblioteca/');
  await page.getByTestId('import-input').setInputFiles({ name: 'libro.pdf', mimeType: 'application/pdf', buffer: Buffer.from(makePdf()) });
  await page.getByRole('button', { name: 'Guardar y abrir' }).click();
  await expect(page).toHaveURL(/\/libro\/\?id=user/);
  await expect(page.getByText('Primera pagina del libro de prueba').first()).toBeVisible({ timeout: 20_000 });
  expect((await page.evaluate(() => (window as unknown as { __v?: string[] }).__v)) ?? []).toEqual([]);
});
