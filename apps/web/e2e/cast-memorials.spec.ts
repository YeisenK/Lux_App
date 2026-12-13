import { expect, test } from '@playwright/test';
// Receptor de la tele (public/cast/index.html) con el SDK de Cast simulado: no hace falta un Chromecast.
test.use({ serviceWorkers: 'block' });
test('receptor de Chromecast: muestra el paso, carga la voz del paquete y usa una barra con muchos pasos', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('https://www.gstatic.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: `
    window.__sent = []; window.__listeners = {};
    window.cast = { framework: {
      CastReceiverContext: { getInstance: () => ({ addCustomMessageListener: (ns, f) => { window.__listeners[ns] = f; }, addEventListener: () => {}, start: () => {}, sendCustomMessage: (ns, id, m) => window.__sent.push(m) }) },
      CastReceiverOptions: function () {}, system: { EventType: { SENDER_CONNECTED: 'c' }, MessageType: { JSON: 'json' } } } };` }));
  await page.goto('/cast/');
  await expect(page.getByText('Elige un rezo en tu teléfono')).toBeVisible();
  await page.evaluate(() => (window as any).__listeners['urn:x-cast:dev.yeisen.lux']({ senderId: 's1', data: { type: 'screen', title: 'Novenario · día 1 de 9', eyebrow: 'Día 1 de 9', heading: 'Oración del día', text: 'Señor, tú eres la resurrección y la vida.', progress: { i: 2, total: 8 }, voice: { pack: location.origin + '/content/packs/audio.oraciones.fraile.json.gz', key: 'prayer:requiem-aeternam', autoplay: false } } }));
  await expect(page.locator('#heading')).toHaveText('Oración del día');
  await expect(page.locator('#count')).toHaveText('3 de 8');
  await expect(page.locator('#bar i')).toHaveCount(8);
  await expect.poll(() => page.evaluate(() => (window as any).luxAudio.src.slice(0, 15)), { timeout: 15000 }).toBe('data:audio/ogg;');
  await page.evaluate(() => (window as any).__listeners['urn:x-cast:dev.yeisen.lux']({ senderId: 's1', data: { type: 'screen', title: 'Rosario', heading: 'Ave María', text: 'Dios te salve', progress: { i: 40, total: 80 } } }));
  await expect(page.locator('#bar')).toHaveClass('one');
  expect(errors).toEqual([]);
});
