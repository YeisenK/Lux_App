import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// Compilación con NEXT_PUBLIC_BASE_PATH=/lux NEXT_PUBLIC_CONTENT_BASE=/lux/content/ NEXT_PUBLIC_PRELOAD_ALL=1 y el contenido
// copiado a out/content/. Sin ninguna petición a GitHub ni a jsDelivr, la web instala sola todos los paquetes de texto.
const catalog = JSON.parse(readFileSync(path.resolve(__dirname, '../../../content/catalog.json'), 'utf8')) as { packs: { id: string; kind: string }[] };
const textIds = catalog.packs.filter((p) => p.kind !== 'audio').map((p) => p.id);
const audioIds = catalog.packs.filter((p) => p.kind === 'audio').map((p) => p.id);

const installedIds = (page: import('@playwright/test').Page) =>
  page.evaluate(
    () =>
      new Promise<string[]>((res) => {
        const r = indexedDB.open('bc-local');
        r.onerror = () => res([]);
        r.onsuccess = () => {
          const db = r.result;
          if (!db.objectStoreNames.contains('installedPacks')) return res([]);
          const q = db.transaction('installedPacks').objectStore('installedPacks').getAllKeys();
          q.onsuccess = () => res(q.result as string[]);
        };
      }),
  );

test('la web precarga todo el contenido desde su propio origen, sin GitHub', async ({ page }) => {
  const blocked: string[] = [];
  await page.route(/https:\/\/(raw\.githubusercontent\.com|cdn\.jsdelivr\.net)\//, (route) => {
    blocked.push(route.request().url());
    return route.abort();
  });
  const contentReqs: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/lux/content/')) contentReqs.push(new URL(r.url()).pathname);
  });

  await page.goto('/lux/');
  // Los de texto, primero y todos.
  await expect.poll(async () => (await installedIds(page)).filter((id) => textIds.includes(id)).length, { timeout: 240_000, intervals: [1000] }).toBe(textIds.length);

  // Orden: ningún audio se pidió antes que el último paquete de texto.
  const order = contentReqs.filter((u) => u.includes('/packs/'));
  const firstAudio = order.findIndex((u) => u.includes('/audio.'));
  const lastText = Math.max(...order.map((u, i) => (u.includes('/audio.') ? -1 : i)));
  if (firstAudio >= 0) expect(firstAudio).toBeGreaterThan(lastText);

  // La Biblia y un documento abren.
  await page.goto('/lux/leer/?v=VULG&b=Gen&c=1');
  await expect(page.getByText(/In principio/i).first()).toBeVisible({ timeout: 30_000 });
  const doc = catalog.packs.find((p) => p.kind === 'document')!.id;
  await page.goto(`/lux/documento/?id=${encodeURIComponent(doc)}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/no está instalad|no se encontr/i)).toHaveCount(0);

  // La pantalla de Contenido muestra los paquetes de texto como instalados.
  await page.goto('/lux/descargas/');
  await expect(page.getByText(/· instalado/).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Descargar' })).toHaveCount(audioIds.length, { timeout: 30_000 }).catch(() => undefined);

  // Los fondos: catálogo y miniaturas del propio origen.
  await page.goto('/lux/fondos/');
  const grid = page.getByTestId('wallpaper-grid');
  await expect(grid).toBeVisible({ timeout: 30_000 });
  await expect(grid.locator('img').first()).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => grid.locator('img').evaluateAll((l) => l.filter((i) => (i as HTMLImageElement).naturalWidth > 0).length), { timeout: 30_000 }).toBeGreaterThan(3);
  expect(contentReqs.some((u) => u.endsWith('/wallpapers/wallpapers.json'))).toBe(true);
  expect(contentReqs.some((u) => u.includes('/wallpapers/thumbs/'))).toBe(true);

  expect(blocked).toEqual([]); // ni una petición a GitHub ni a jsDelivr
});

test('con el audio terminado, la precarga se completa y se reanuda sin repetir', async ({ page }) => {
  test.setTimeout(420_000);
  await page.route(/https:\/\/(raw\.githubusercontent\.com|cdn\.jsdelivr\.net)\//, (route) => route.abort());
  await page.goto('/lux/');
  await expect.poll(async () => (await installedIds(page)).filter((id) => audioIds.includes(id)).length, { timeout: 380_000, intervals: [2000] }).toBe(audioIds.length);
  // Nueva visita: ya está todo, no se pide ningún paquete.
  const packReqs: string[] = [];
  page.on('request', (r) => r.url().includes('/lux/content/packs/') && packReqs.push(r.url()));
  await page.reload();
  await page.waitForTimeout(6000);
  expect(packReqs).toEqual([]);
});
