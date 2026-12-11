import { expect, test, type Page } from '@playwright/test';

// «Santos que te acompañan» sobre la compilación estática con contenido propio:
//   NEXT_PUBLIC_CONTENT_BASE=/content/ pnpm build && pnpm exec playwright test -c playwright.static.config.ts saints

// El service worker haría las peticiones por su cuenta y `page.route` no las vería.
test.use({ serviceWorkers: 'block' });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bc.onboarding.v1', 'true'));
});

const choose = async (page: Page, id: string, button: string | RegExp) => {
  await page.goto(`/santo/?id=${id}`);
  await page.getByTestId('saint-actions').getByRole('button', { name: button }).click();
  await page.getByTestId('choose-saint').getByRole('button', { name: /^(Elegir|Guardar cambios)$/ }).click();
  await expect(page.getByTestId('choose-saint')).toBeHidden();
};

const savedDetails = (page: Page) => page.evaluate(() => new Promise<string[]>((res, rej) => {
  const r = indexedDB.open('bc-local');
  r.onerror = () => rej(r.error);
  r.onsuccess = () => { const q = r.result.transaction('saintDetails').objectStore('saintDetails').getAllKeys(); q.onsuccess = () => { res(q.result as string[]); r.result.close(); }; };
}));

test('elegir a San José se conserva al recargar y su ficha sigue completa sin red', async ({ page }) => {
  await choose(page, 'san-jose', 'Elegir como santo del año');
  await expect.poll(() => savedDetails(page)).toContain('san-jose');
  await page.goto('/santos/');
  await expect(page.getByTestId('companions')).toContainText('San José');
  await page.reload();
  await expect(page.getByTestId('companions')).toContainText('Mi santo del año');
  await page.route('**/content/saints/**', (r) => r.abort());
  await page.goto('/santo/?id=san-jose');
  await expect(page.getByTestId('saint-extras')).toContainText('Reflexiones');
  await expect(page.getByTestId('saint-prayer').first()).toBeVisible();
});

test('un santo no elegido, sin red, muestra la ficha base y permite reintentar', async ({ page }) => {
  await page.route('**/content/saints/**', (r) => r.abort());
  await page.goto('/santo/?id=carlo-acutis');
  await expect(page.getByRole('heading', { name: 'Biografía' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible({ timeout: 30_000 });
  // En el primer arranque, instalar los paquetes incluidos repite todas las consultas: se espera a que acabe para que el
  // contenido vuelva por el botón y no por esa repetición.
  await page.waitForLoadState('networkidle');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
  await page.unroute('**/content/saints/**');
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByTestId('saint-extras')).toBeVisible();
});

test('el descubrimiento se puede omitir entero, volver atrás y justifica lo que sugiere', async ({ page }) => {
  await page.goto('/santos/descubrir/');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Omitir' }).click();
  await expect(page.getByTestId('discover-results')).toContainText('no hay una coincidencia clara');
  expect(await page.getByTestId('suggestion').count()).toBeGreaterThanOrEqual(3);
  await page.getByRole('button', { name: 'Revisar mis respuestas' }).click();
  await expect(page.getByText('Paso 5 de 5')).toBeVisible();
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Atrás' }).click();
  await page.getByRole('group', { name: /Cuáles te gustaría fortalecer/ }).getByRole('button', { name: 'Paciencia' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Omitir' }).click();
  await expect(page.getByTestId('discover-results')).toContainText('Por qué te lo sugerimos');
  await expect(page.getByTestId('discover-results')).toContainText('Quieres fortalecer');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Borrar mis respuestas' })).toBeVisible();
});

test('el descubrimiento funciona con todas las respuestas marcadas', async ({ page }) => {
  await page.goto('/santos/descubrir/');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  for (let i = 1; i <= 5; i++) {
    await expect(page.getByText(`Paso ${i} de 5`)).toBeVisible();
    for (const chip of await page.locator('fieldset button').all()) await chip.click();
    await page.getByRole('button', { name: i === 5 ? 'Ver sugerencias' : 'Continuar' }).click();
  }
  await expect(page.getByTestId('discover-results')).toContainText('Por qué te lo sugerimos');
  await page.getByRole('button', { name: 'Conocer a otros' }).click();
  expect(await page.getByTestId('suggestion').count()).toBeGreaterThanOrEqual(3);
});

test('cambiar el santo del año deja el anterior en el historial y no toca la confirmación', async ({ page }) => {
  await choose(page, 'monica-de-hipona', 'Es mi santo de confirmación');
  await choose(page, 'san-jose', 'Elegir como santo del año');
  await choose(page, 'juan-diego', 'Elegir como santo del año');
  await page.goto('/santos/');
  const c = page.getByTestId('companions');
  await expect(c).toContainText('Santo de mi confirmación');
  await expect(c).toContainText('Mónica');
  await expect(page.getByTestId('year-history')).toContainText('San José');
});

test('catálogo: filtros en la URL, colección y santo al azar', async ({ page }) => {
  await page.goto('/santos/explorar/?virtud=paciencia');
  await expect(page.getByRole('button', { name: 'Filtros (1)' })).toBeVisible();
  await page.getByRole('button', { name: 'Quitar filtros' }).click();
  await expect(page).toHaveURL(/explorar\/$/);
  await page.getByRole('searchbox', { name: 'Buscar un santo' }).fill('monica');
  await expect(page).toHaveURL(/q=monica/);
  await expect(page.getByTestId('saint-explorer')).toContainText('Santa Mónica');
  await page.getByRole('searchbox', { name: 'Buscar un santo' }).fill('');
  await page.getByRole('button', { name: 'Conocer', exact: true }).click();
  await expect(page.getByTestId('random-saint')).toBeVisible();
});

test('tarjeta de Inicio: con varios santos de devoción, rota o se fija el elegido', async ({ page }) => {
  await choose(page, 'monica-de-hipona', 'Agregar a mis santos');
  await choose(page, 'martin-de-porres', 'Agregar a mis santos');
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('bc.settings') ?? '{}');
    localStorage.setItem('bc.settings', JSON.stringify({ ...s, homeLayout: [{ id: 'santo-devocion', size: 'large' }, { id: 'companero', size: 'small' }] }));
  });
  await page.goto('/');
  const card = page.getByTestId('saint-card-santo-devocion');
  await card.getByRole('button', { name: 'Uno distinto cada día' }).click();
  await page.getByRole('radio', { name: /Porres/ }).check();
  await page.getByRole('button', { name: 'Listo' }).click();
  await expect(card).toContainText('San Martín de Porres');
  await page.reload();
  await expect(card).toContainText('San Martín de Porres');
  await expect(card.getByRole('button', { name: 'Cambiar de santo' })).toBeVisible();
});

test('los paquetes ya instalados no se vuelven a descargar', async ({ page }) => {
  await page.goto('/santos/explorar/');
  await expect(page.getByTestId('saint-explorer')).toBeVisible();
  await page.waitForLoadState('networkidle');
  const again: string[] = [];
  page.on('request', (r) => { if (/packs\/(saints|prayers)\.es\.pack/.test(r.url())) again.push(r.url()); });
  await page.goto('/santos/');
  await expect(page.getByTestId('companions')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(again).toEqual([]);
});
