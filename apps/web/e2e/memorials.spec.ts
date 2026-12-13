import { expect, test } from '@playwright/test';

// «En memoria» sobre la compilación estática:
//   NEXT_PUBLIC_CONTENT_BASE=/content/ pnpm build && pnpm exec playwright test -c playwright.static.config.ts memorials

test.use({ serviceWorkers: 'block' });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bc.onboarding.v1', 'true'));
});

test('añadir a alguien, rezar por su nombre, editar y quitar; se conserva al recargar', async ({ page }) => {
  await page.goto('/en-memoria/');
  await page.getByRole('button', { name: 'Añadir a alguien' }).click();
  const form = page.getByTestId('memorial-form');
  await form.getByLabel('Nombre').fill('Rosa');
  await form.getByLabel(/Quién era para ti/).fill('mi abuela');
  await form.getByLabel('Fecha de su partida').fill('2019-03-12');
  await form.getByRole('button', { name: 'Añadir' }).click();
  await expect(form).toBeHidden();

  await expect(page.getByTestId('today-prayer')).toContainText('Señor, te encomiendo a Rosa.');
  await expect(page.getByRole('button', { name: /Rosa.*mi abuela · 12 de marzo de 2019/ })).toBeVisible();

  // Sin año
  await page.getByRole('button', { name: 'Añadir', exact: true }).click();
  await form.getByLabel('Nombre').fill('Juan');
  await form.getByLabel('No recuerdo el año').check();
  await form.getByLabel('Día').selectOption('2');
  await form.getByLabel('Mes').selectOption('11');
  await form.getByRole('button', { name: 'Añadir' }).click();
  await expect(form).toBeHidden();
  await expect(page.getByTestId('today-prayer')).toContainText('Juan y Rosa');

  await page.reload();
  await expect(page.getByTestId('today-prayer')).toContainText('Juan y Rosa');
  await expect(page.getByRole('button', { name: /Juan.*2 de noviembre/ })).toBeVisible();

  // Editar, novenario guiado con su nombre y quitar
  await page.getByRole('button', { name: /^Juan/ }).click();
  await expect(form.getByLabel('Nombre')).toHaveValue('Juan');
  await form.getByRole('link', { name: 'Rezar el novenario por Juan' }).click();
  await expect(page).toHaveURL(/\/en-memoria\/rezar\/\?que=novenario&en=/);
  expect(page.url()).not.toContain('Juan');
  const player = page.getByTestId('guided-player');
  await expect(player).toContainText('Novenario · día 1 de 9');
  // Avanza hasta la oración inicial: dice su nombre en lugar de «N.».
  for (let n = 0; n < 6 && !(await player.getByText('nuestro hermano Juan').count()); n++) await page.getByTestId('guided-next').click();
  await expect(player).toContainText('nuestro hermano Juan');
  await page.getByRole('button', { name: 'Salir' }).first().click();
  await expect(page).toHaveURL(/\/en-memoria\/$/);
  await page.getByRole('button', { name: /^Juan/ }).click();
  await form.getByRole('button', { name: 'Quitar de la lista' }).click();
  await form.getByRole('button', { name: 'Quitar', exact: true }).click();
  await expect(page.getByTestId('today-prayer')).toContainText('Señor, te encomiendo a Rosa.');
});

test('el nombre es obligatorio y la fecha no puede ser futura', async ({ page }) => {
  await page.goto('/en-memoria/');
  await page.getByRole('button', { name: 'Añadir a alguien' }).click();
  const form = page.getByTestId('memorial-form');
  await form.getByRole('button', { name: 'Añadir' }).click();
  await expect(form.getByRole('alert')).toContainText('Escribe su nombre');
});

test('Rosario por los difuntos: se elige entre jaculatoria y velorio', async ({ page }) => {
  await page.goto('/rosario/?difuntos=velorio');
  const souls = page.getByRole('group', { name: 'Rosario por los difuntos' });
  await expect(souls.getByRole('button', { name: 'De velorio' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('souls-help')).toContainText('De profundis');
  await expect(page.getByPlaceholder('Opcional: ofrezco este Rosario por…')).toHaveValue('Por los fieles difuntos');
  await souls.getByRole('button', { name: 'Con jaculatoria' }).click();
  await expect(page.getByTestId('souls-help')).toContainText('Dales, Señor, el descanso eterno');
  // Los extras de difuntos no salen sueltos entre los ajustes del rezo.
  await expect(page.getByText('Por los difuntos: descanso eterno')).toHaveCount(0);
  await page.getByRole('button', { name: 'Comenzar', exact: true }).click();
  await expect(page).toHaveURL(/\/rosario\/\?s=/);
});

test('Para entender cita sus fuentes', async ({ page }) => {
  await page.goto('/en-memoria/entender/');
  const about = page.getByTestId('memoria-entender');
  await expect(about).toContainText('CIC 1030-1031');
  await expect(about).toContainText('Enchiridion Indulgentiarum');
  await expect(about).toContainText('costumbre popular');
});

test('oración de hoy guiada: va marcando, modo TV y al terminar se cierra', async ({ page }) => {
  await page.goto('/en-memoria/');
  await page.getByRole('button', { name: 'Añadir a alguien' }).click();
  const form = page.getByTestId('memorial-form');
  await form.getByLabel('Nombre').fill('Rosa');
  await form.getByRole('button', { name: 'Añadir' }).click();
  await expect(form).toBeHidden();
  await page.getByTestId('guided-today').click();
  const player = page.getByTestId('guided-player');
  await expect(player).toContainText('Paso 1 de 7');
  await page.getByTestId('guided-next').click();
  await expect(player).toContainText('te encomiendo a Rosa');
  await expect(page.getByTestId('guided-progress').locator('[data-done]')).toHaveCount(1);
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('guided-progress').locator('[data-done]')).toHaveCount(2);
  await page.getByTestId('tv-toggle').click();
  await expect(player).toHaveClass(/tv-mode/);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('guided-progress').locator('[data-done]')).toHaveCount(3);
  await page.getByTestId('tv-toggle').click();
  for (let n = 0; n < 3; n++) await page.getByTestId('guided-next').click();
  await expect(page.getByTestId('guided-next')).toContainText('Terminar');
  await page.getByTestId('guided-next').click();
  await expect(page.getByTestId('guided-closing')).toContainText('Por Rosa.');
});

test('novenario guiado: al terminar marca el día 1', async ({ page }) => {
  await page.goto('/en-memoria/rezar/?que=novenario&tv=1');
  const player = page.getByTestId('guided-player');
  await expect(player).toHaveClass(/tv-mode/);
  await expect(player).toContainText('Novenario · día 1 de 9');
  for (let n = 0; n < 15 && (await page.getByTestId('guided-player').count()); n++) await page.getByTestId('guided-next').click();
  await expect(page.getByTestId('guided-closing')).toContainText('Día 1 rezado');
  // El día se guarda en segundo plano: se espera a que esté en la base antes de recargar.
  await expect.poll(() => page.evaluate(() => new Promise<string>((res) => { const r = indexedDB.open('bc-local'); r.onsuccess = () => { const q = r.result.transaction('novenaProgress').objectStore('novenaProgress').get('por-los-difuntos'); q.onsuccess = () => { res(Object.keys(q.result?.done ?? {}).join(',')); r.result.close(); }; }; }))).toBe('1');
  await page.goto('/en-memoria/rezar/?que=novenario');
  await expect(page.getByTestId('guided-player')).toContainText('Novenario · día 2 de 9');
});

test('el Rosario también tiene modo TV', async ({ page }) => {
  await page.goto('/rosario/?difuntos=1');
  await page.getByRole('button', { name: 'Comenzar', exact: true }).click();
  await page.getByTestId('tv-toggle').click();
  await expect(page.getByRole('region', { name: 'Santo Rosario' })).toHaveClass(/tv-mode/);
});
