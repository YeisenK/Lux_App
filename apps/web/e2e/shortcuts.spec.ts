import { expect, test } from '@playwright/test';

// Atajos, avisos de los santos y voz bajo demanda, sobre la compilación estática (playwright.static.config.ts).
test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bc.onboarding.v1', 'true'));
});

test('los atajos se eligen, se ordenan, se conservan y se restablecen', async ({ page, isMobile }) => {
  await page.goto('/');
  const card = page.getByTestId('quick-access');
  await expect(card.getByRole('link', { name: /Mis santos/ })).toHaveAttribute('href', /\/santos\/$/);
  await card.getByRole('button', { name: 'Editar los atajos' }).click();
  const editor = page.getByTestId('shortcuts-editor');
  await editor.getByRole('button', { name: 'Añadir Confesión' }).click();
  await editor.getByRole('button', { name: 'Quitar Buscar' }).click();
  await editor.getByRole('button', { name: 'Subir Mis santos' }).click();
  await editor.getByRole('button', { name: 'Listo' }).click();
  await expect(editor).toBeHidden();
  const names = () => card.getByRole('link').locator('span.font-semibold').allTextContents();
  const want = ['Rosario', 'Liturgia de las Horas', 'Mis santos', 'Novenas', 'Calendario', 'Confesión'];
  expect(await names()).toEqual(want);
  await page.reload();
  await expect.poll(names).toEqual(want);
  if (!isMobile) await expect(page.getByTestId('sidebar-shortcuts').getByRole('link')).toHaveText(want);
  await card.getByRole('button', { name: 'Editar los atajos' }).click();
  await editor.getByRole('button', { name: 'Restablecer' }).click();
  await editor.getByRole('button', { name: 'Listo' }).click();
  await expect.poll(async () => (await names()).at(-1)).toBe('Buscar');
});

test('el aviso de las fiestas se activa en la pantalla de los santos, sin encender el resto', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  await page.goto('/santo/?id=san-jose');
  await page.getByTestId('saint-actions').getByRole('button', { name: 'Elegir como santo del año' }).click();
  await page.getByTestId('choose-saint').getByRole('button', { name: 'Elegir', exact: true }).click();
  await expect(page.getByTestId('choose-saint')).toBeHidden();
  await page.goto('/santos/');
  const box = page.getByTestId('feast-notice');
  await box.getByText('Avisarme en sus fiestas').click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(box.getByRole('switch', { name: /También la víspera/ })).toBeVisible();
  // Se mira lo guardado: Chromium sin interfaz vuelve a decir «denied» al cambiar de página aunque se haya concedido.
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bc.settings') ?? '{}') as Record<string, unknown>);
  expect(saved).toMatchObject({ notifyEnabled: true, notifyCompanions: true, notifyVerse: false });
});

test('la voz no se descarga al abrir Lux y se ofrece al querer escuchar', async ({ page }) => {
  const voice: string[] = [];
  page.on('request', (r) => { if (r.url().includes('audio.oraciones.fraile')) voice.push(r.url()); });
  await page.goto('/oracion/?id=padre-nuestro');
  const listen = page.getByRole('button', { name: 'Escuchar oración' }).first();
  await expect(listen).toBeVisible({ timeout: 30_000 });
  await page.waitForLoadState('networkidle');
  expect(voice).toEqual([]);
  await listen.click();
  await page.route('**/audio.oraciones.fraile.pack', (r) => r.abort());
  await page.getByRole('button', { name: 'Descargar la voz' }).click();
  await expect(page.getByTestId('voice-download').getByRole('alert')).toBeVisible();
  await page.unroute('**/audio.oraciones.fraile.pack');
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByTestId('voice-download')).toBeHidden({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: /Escuchar oración|Pausar audio/ }).first()).toBeVisible();
});
