import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

// Pruebas sobre la compilación estática (playwright.static.config.ts): Inicio editable, Misa y fondos.

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bc.onboarding.v1', 'true'));
});

const cardIds = (page: Page) => page.locator('[data-home-card]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.homeCard));

async function longPress(page: Page, selector: string) {
  const el = page.locator(selector).first();
  await el.scrollIntoViewIfNeeded();
  const b = (await el.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + Math.min(40, b.height / 2));
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
}

test('Inicio: mantener pulsado entra en edición; añadir, cambiar tamaño, quitar y conservar al recargar', async ({ page }, info) => {
  await page.goto('/');
  await expect(page.getByTestId('home-grid')).toBeVisible();
  await expect.poll(() => cardIds(page)).toContain('hoy');
  expect(await cardIds(page)).not.toContain('versiculo');

  // Escritorio: botón Editar; móvil: sin botón, pulsación larga.
  const editBtn = page.getByTestId('edit-home');
  if (info.project.name === 'desktop-chrome') {
    await expect(editBtn).toBeVisible();
    await editBtn.click();
  } else {
    await expect(editBtn).toBeHidden();
    await longPress(page, '[data-home-card=santo]');
  }
  await expect(page.getByTestId('home-edit-bar')).toBeVisible();
  await expect(page).toHaveURL(/\/$/); // la pulsación no navega

  // Añadir «Versículo del día».
  await page.getByTestId('home-edit-bar').getByRole('button', { name: /Añadir/ }).click();
  await page.getByRole('button', { name: 'Añadir Versículo del día' }).click();
  await page.keyboard.press('Escape');
  expect(await cardIds(page)).toContain('versiculo');

  // Cambiar el tamaño del santo a pequeño y quitar «Tal día como hoy».
  await page.getByRole('button', { name: 'Cambiar tamaño de Santo del día' }).click();
  await page.getByRole('button', { name: 'Quitar Tal día como hoy' }).click();
  expect(await cardIds(page)).not.toContain('historia');

  await page.getByTestId('home-edit-bar').getByRole('button', { name: 'Listo' }).click();
  await expect(page.getByTestId('home-edit-bar')).toBeHidden();

  await page.waitForTimeout(600); // los ajustes se guardan en IndexedDB de forma asíncrona
  await page.reload();
  // Tras recargar, los ajustes llegan de IndexedDB de forma asíncrona: esperar a que se apliquen.
  await expect.poll(() => cardIds(page), { timeout: 10_000 }).toContain('versiculo');
  expect(await cardIds(page)).not.toContain('historia');
  const santo = page.locator('[data-home-card=santo]');
  await expect(santo).toHaveClass(/col-span-1/);
});

test('Inicio: arrastrar una tarjeta grande de abajo hasta arriba la deja arriba, sin vaivén', async ({ page }) => {
  const vp = page.viewportSize()!;
  await page.setViewportSize({ width: vp.width, height: 3000 }); // todas las tarjetas a la vista
  await page.goto('/');
  await expect(page.getByTestId('home-grid')).toBeVisible();
  await page.waitForTimeout(1000);
  await longPress(page, '[data-home-card=santo]');
  await expect(page.getByTestId('home-edit-bar')).toBeVisible();
  const ids = await cardIds(page);
  const moving = 'novenas';
  expect(ids.indexOf(moving)).toBeGreaterThan(4);
  const a = (await page.locator(`[data-home-card=${moving}]`).boundingBox())!;
  const top = (await page.locator('[data-home-card=hoy]').boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + 40);
  await page.mouse.down();
  await page.waitForTimeout(300);
  // Subida lenta, pasando por encima de todas las tarjetas intermedias.
  await page.mouse.move(a.x + a.width / 2, top.y + 15, { steps: 60 });
  await page.waitForTimeout(800);
  await page.mouse.up();
  await page.waitForTimeout(500);
  const next = await cardIds(page);
  expect(next[0]).toBe(moving);
  expect(next.slice(1)).toEqual(ids.filter((x) => x !== moving));
  await page.getByTestId('home-edit-bar').getByRole('button', { name: 'Listo' }).click();
  await page.waitForTimeout(600);
  await page.reload();
  expect((await cardIds(page))[0]).toBe(moving);
});

test('Misa: índice, explicación de un momento con citas bíblicas y librito', async ({ page }) => {
  await page.goto('/misa/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText(/Ritos iniciales/i).first()).toBeVisible();
  await page.goto('/misa/?parte=gloria');
  await expect(page.getByText('Lc 2,13-14').first()).toBeVisible();
  await page.goto('/misa/librito/');
  await expect(page.locator('.booklet')).toBeVisible();
  for (const pdf of ['/misa/lux-misa-folleto.pdf', '/misa/lux-misa-paginas.pdf']) {
    const r = await page.request.get(pdf);
    expect(r.ok()).toBe(true);
    expect((await r.body()).subarray(0, 4).toString()).toBe('%PDF');
  }
});

test('Fondos (web): versión para computadora por defecto, descarga directa y opción de celular', async ({ page }) => {
  const dir = path.resolve(__dirname, '../../../content/wallpapers');
  await page.route('https://raw.githubusercontent.com/**/content/wallpapers/**', async (route) => {
    const rel = new URL(route.request().url()).pathname.split('/content/wallpapers/')[1]!;
    const type = rel.endsWith('.json') ? 'application/json' : rel.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
    await route.fulfill({ body: await readFile(path.join(dir, rel)), contentType: type, headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto('/fondos/');
  await expect(page.getByText(/Galaxy|1440 × 3120/)).toHaveCount(0);
  await expect(page.getByTestId('wallpaper-grid')).toHaveAttribute('data-format', 'desktop');
  // En la web no se guardan en el dispositivo: no hay pestaña «Descargados».
  await expect(page.getByRole('button', { name: /Descargados/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Batalla espiritual' }).click();
  await page.getByRole('button', { name: /^San Miguel vence a Satanás/ }).click();
  const viewer = page.getByTestId('wallpaper-viewer');
  await expect(viewer).toHaveAttribute('data-format', 'desktop');
  await expect(viewer.getByTestId('wallpaper-image')).toHaveAttribute('src', /\/desktop\/giordano-san-miguel\.jpg$/);
  await expect(viewer.getByText('Dominio público')).toBeVisible();
  // Un toque: descarga el archivo al equipo.
  const [dl] = await Promise.all([page.waitForEvent('download'), viewer.getByRole('button', { name: /^Descargar para computadora \(3840 × 2160 · / }).click()]);
  expect(dl.suggestedFilename()).toBe('Lux - San Miguel vence a Satanás.jpg');
  // Versión de celular: imagen vertical, entera, en el marco del teléfono.
  await viewer.getByRole('button', { name: 'Celular' }).click();
  await expect(viewer).toHaveAttribute('data-format', 'phone');
  await expect(viewer.getByTestId('wallpaper-image')).toHaveAttribute('src', /\/giordano-san-miguel\.jpg$/);
  // La imagen se vuelve a montar al cambiar de formato: se espera a que tenga tamaño.
  await expect.poll(async () => { const b = await viewer.getByTestId('wallpaper-image').boundingBox(); return b ? b.height / b.width : 0; }).toBeGreaterThan(2);
  const [dl2] = await Promise.all([page.waitForEvent('download'), viewer.getByRole('button', { name: /^Descargar para celular \(1440 × 3120 · / }).click()]);
  expect(dl2.suggestedFilename()).toBe('Lux - San Miguel vence a Satanás.jpg');
  await viewer.getByRole('button', { name: 'Cerrar' }).click();
  await expect(page.getByTestId('wallpaper-grid')).toHaveAttribute('data-format', 'phone');
});

test('Descubrir: pestaña activa, contenido del día, categorías y buscador', async ({ page }) => {
  await page.goto('/descubrir/');
  await expect(page.getByRole('heading', { name: 'Descubrir', level: 1 })).toBeVisible();
  // La pestaña «Descubrir» sustituye a «Biblioteca» y se marca como activa (barra inferior o menú lateral).
  await expect(page.getByRole('link', { name: 'Descubrir', exact: true }).locator('visible=true').first()).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Biblioteca', exact: true }).locator('visible=true')).toHaveCount(0);
  // Contenido real de la app (datos incluidos): cuadro del día y oraciones.
  await expect(page.getByRole('heading', { name: 'Cuadro del día' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Una oración para hoy' })).toBeVisible({ timeout: 20_000 });
  // Categorías: filtran las secciones.
  await page.getByRole('button', { name: 'Padres', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Cuadro del día' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Palabra de los Padres' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Todo', exact: true }).click();
  // Buscador global: no pregunta dónde buscar; el resultado sale repartido por secciones.
  await expect(page.getByRole('group', { name: 'Dónde buscar' })).toHaveCount(0);
  const box = page.getByRole('searchbox', { name: 'Buscar' });
  await box.fill('angelus');
  await box.press('Enter');
  await expect(page).toHaveURL(/\/buscar\/\?q=angelus$/);
  await expect(page.getByRole('heading', { name: /Oraciones y novenas/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Ángelus/ }).first()).toBeVisible({ timeout: 15_000 });
  // Las pestañas dividen el resultado.
  await page.getByRole('group', { name: 'Mostrar resultados de' }).getByRole('button', { name: 'Oraciones' }).click();
  await expect(page).toHaveURL(/s=oraciones/);
  await expect(page.getByText(/\d+ resultados?/)).toBeVisible();
});

test('Guardados: chips, estados vacíos y alias de Marcadores; Biblioteca dentro de Mi espacio', async ({ page }) => {
  await page.goto('/guardados/');
  await expect(page.getByRole('heading', { name: 'Guardados', level: 1 })).toBeVisible();
  await expect(page.getByText('Aún no tienes favoritas')).toBeVisible();
  for (const [chip, vacio] of [['Subrayados y notas', 'Sin subrayados ni notas'], ['Citas', 'Sin citas guardadas'], ['Fondos', 'Ningún fondo descargado'], ['Libros propios', 'Aún no has traído libros']] as const) {
    await page.getByRole('group', { name: 'Qué ver' }).getByRole('button', { name: chip }).click();
    await expect(page.getByText(vacio)).toBeVisible();
  }
  await page.getByRole('group', { name: 'Qué ver' }).getByRole('button', { name: 'Marcadores' }).click();
  await expect(page).toHaveURL(/t=marcadores/);
  await expect(page.getByText('Aún no hay marcadores')).toBeVisible({ timeout: 15_000 });
  // /marcadores/ sigue funcionando como alias.
  await page.goto('/marcadores/');
  await expect(page.getByRole('heading', { name: 'Guardados', level: 1 })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Historial' })).toBeVisible();
  // Mi espacio enlaza a Guardados y contiene la biblioteca; /biblioteca/ ilumina Mi espacio.
  await page.goto('/mas/');
  await expect(page.getByRole('heading', { name: 'Mi biblioteca' })).toBeVisible();
  await expect(page.locator('main a[href="/guardados/"]').first()).toBeVisible();
  await page.goto('/biblioteca/');
  await expect(page.getByRole('link', { name: 'Mi espacio', exact: true }).locator('visible=true').first()).toHaveAttribute('aria-current', 'page');
});

test('Favorita de una oración: el corazón se marca y aparece un aviso con «Deshacer»', async ({ page }) => {
  await page.goto('/oracion/?id=padre-nuestro');
  const fav = page.getByRole('button', { name: 'Añadir a favoritas' });
  await expect(fav).toBeVisible({ timeout: 20_000 });
  await fav.click();
  await expect(page.getByRole('button', { name: 'Quitar de favoritas' })).toHaveAttribute('aria-pressed', 'true');
  const aviso = page.getByRole('status').filter({ hasText: 'Añadida a favoritas' });
  await expect(aviso).toBeVisible();
  // Deshacer quita la favorita y el aviso se cierra.
  await aviso.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByRole('button', { name: 'Añadir a favoritas' })).toHaveAttribute('aria-pressed', 'false');
});

test('Hoja: se cierra con animación (sigue en el DOM un momento y luego desaparece)', async ({ page }) => {
  await page.goto('/galeria/');
  await page.locator('[data-testid=gallery-grid] button').first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(600); // acaba la animación de entrada
  // Muestreo por cuadros: en qué momentos existe el diálogo tras pulsar «Cerrar».
  await page.evaluate(() => {
    const w = window as unknown as { __s: Array<[number, boolean]>; __c: number };
    w.__s = [];
    w.__c = 0;
    document.addEventListener('click', () => { w.__c = performance.now(); }, { capture: true, once: true });
    const tick = () => { w.__s.push([performance.now(), !!document.querySelector('[role=dialog]')]); if (performance.now() - (w.__c || performance.now()) < 900) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await page.getByRole('button', { name: 'Cerrar' }).click();
  await expect(dialog).toHaveCount(0);
  await page.waitForTimeout(300);
  const { s, c } = await page.evaluate(() => { const w = window as unknown as { __s: Array<[number, boolean]>; __c: number }; return { s: w.__s, c: w.__c }; });
  const stillThere = s.filter(([t, on]) => t >= c && on);
  const last = stillThere[stillThere.length - 1]!;
  expect(stillThere.length).toBeGreaterThan(2); // varios cuadros con la hoja aún montada
  expect(last[0] - c).toBeGreaterThan(100); // dura de verdad, no es un parpadeo
  expect(last[0] - c).toBeLessThan(600); // y termina
});

test('«Ver imagen en galería» abre la obra de la cabecera y Volver regresa', async ({ page }) => {
  await page.goto('/momento/?id=mananitas-guadalupe');
  const link = page.getByTestId('gallery-link');
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/galeria\/\?obra=/);
  const hoja = page.getByRole('dialog');
  await expect(hoja.getByRole('heading').first()).toContainText('Guadalupe');
  await expect.poll(() => hoja.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(200);
  await page.keyboard.press('Escape');
  await expect(hoja).toHaveCount(0);
  await expect(page).toHaveURL(/\/galeria\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/mananitas-guadalupe/);
});

test('Volver a Galería restaura el scroll y el foco va al título', async ({ page }) => {
  await page.goto('/galeria/');
  await expect(page.getByTestId('gallery-grid')).toBeVisible();
  await page.waitForTimeout(500);
  await page.evaluate(() => window.scrollTo(0, 1500));
  await page.waitForTimeout(400); // el scroll se guarda con un pequeño retardo
  const y0 = await page.evaluate(() => window.scrollY);
  expect(y0).toBeGreaterThan(1000);
  await page.evaluate(() => (window as unknown as { next: { router: { push(u: string): void } } }).next.router.push('/novenas/'));
  await expect(page).toHaveURL(/\/novenas\//);
  await expect(page.getByRole('heading', { name: 'Novenas', level: 1 })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe('H1');
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(50);
  await page.goBack();
  await expect(page.getByTestId('gallery-grid')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 3000 }).toBeGreaterThan(y0 - 40);
});

test('Horas: los ajustes viven en una hoja que se abre desde la cabecera', async ({ page }) => {
  await page.goto('/horas/');
  const abrir = page.getByRole('button', { name: 'Ajustes de las Horas' });
  await expect(abrir).toBeVisible({ timeout: 20_000 });
  // En la página ya no hay ajustes sueltos.
  await expect(page.getByText('Salmodia complementaria')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^(Rezar|Continuar)/ })).toBeVisible();
  await abrir.click();
  const hoja = page.getByRole('dialog');
  await expect(hoja).toBeVisible();
  await expect(hoja.getByText('Invitatorio')).toBeVisible();
  await hoja.getByRole('button', { name: 'Latín' }).click();
  await expect(hoja.getByRole('button', { name: 'Latín' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(hoja).toHaveCount(0);
});

test('Modo oración: al leer se oculta la barra inferior y vuelve al subir', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'pixel-7', 'la barra inferior solo existe en móvil');
  await page.goto('/oracion/?id=padre-nuestro');
  const barra = page.locator('nav[data-bottom-bar]');
  await expect(page.locator('.prayer-text').first()).toBeVisible({ timeout: 20_000 });
  const alto = page.viewportSize()!.height;
  const arriba = async () => (await barra.boundingBox())!.y;
  expect(await arriba()).toBeLessThan(alto);
  for (let y = 100; y <= 700; y += 100) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(60);
  }
  await expect(page.locator('html')).toHaveAttribute('data-focus-mode', '');
  await expect.poll(arriba).toBeGreaterThanOrEqual(alto - 1);
  // Al subir vuelve.
  await page.evaluate(() => window.scrollTo(0, 560));
  await expect(page.locator('html')).not.toHaveAttribute('data-focus-mode', '');
  await expect.poll(arriba).toBeLessThan(alto);
});

test('Calendario: un solo indicador por día y el cambio de mes se desliza con dirección y gesto', async ({ page }) => {
  await page.goto('/calendario/?d=2026-12-06');
  const mes = page.getByTestId('calendar-month');
  await expect(mes).toHaveText('Diciembre 2026');
  await expect(page.getByTestId('calendar-legend')).toContainText('Solemnidad');
  // Navidad es solemnidad: lleva anillo; un día ordinario no.
  await expect(page.locator('[data-date="2026-12-25"]')).toHaveAttribute('data-solemn', 'true');
  await expect(page.locator('[data-date="2026-12-10"]')).not.toHaveAttribute('data-solemn', 'true');
  const grid = page.locator('.cal-grid');
  await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await expect(mes).toHaveText('Enero 2027');
  await expect(grid).toHaveAttribute('data-dir', '1');
  await page.getByRole('button', { name: 'Mes anterior' }).click();
  await expect(mes).toHaveText('Diciembre 2026');
  await expect(grid).toHaveAttribute('data-dir', '-1');
  // Gesto: deslizar a la izquierda = mes siguiente; a la derecha = anterior.
  const b = (await page.getByTestId('calendar-swipe').boundingBox())!;
  const y = b.y + 60;
  await page.mouse.move(b.x + b.width - 30, y);
  await page.mouse.down();
  await page.mouse.move(b.x + 30, y + 4, { steps: 6 });
  await page.mouse.up();
  await expect(mes).toHaveText('Enero 2027');
  await expect(grid).toHaveAttribute('data-dir', '1');
  await page.mouse.move(b.x + 30, y);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width - 30, y + 4, { steps: 6 });
  await page.mouse.up();
  await expect(mes).toHaveText('Diciembre 2026');
  await expect(grid).toHaveAttribute('data-dir', '-1');
});

test('Ajustes: miniaturas de tema en vivo con los colores de cada tema y cambio al tocar', async ({ page }) => {
  await page.goto('/ajustes/');
  const picker = page.getByRole('group', { name: 'Tema' });
  await expect(picker.getByRole('button')).toHaveCount(6);
  const bg = (t: string) => picker.locator(`[data-theme-option="${t}"] .theme-preview`).first().evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(await bg('black')).toBe('rgb(0, 0, 0)');
  expect(await bg('light')).toBe('rgb(251, 250, 255)');
  expect(await bg('sepia')).toBe('rgb(244, 234, 212)');
  await picker.getByRole('button', { name: 'Sepia' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sepia');
  await expect(picker.getByRole('button', { name: 'Sepia' })).toHaveAttribute('aria-pressed', 'true');
  // La explicación larga está plegada.
  await expect(page.getByText('Más información').first()).toBeVisible();
  await expect(page.getByText(/Azul noche es el oscuro anterior/)).toBeHidden();
});

test('Momentos de gracia: la Hora de Gracia sale en Inicio el 8 de diciembre a mediodía y abre su pantalla', async ({ browser }) => {
  const ctx = await browser.newContext({ timezoneId: 'America/Mexico_City' });
  await ctx.addInitScript(() => localStorage.setItem('bc.onboarding.v1', 'true'));
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2026-12-08T18:30:00Z')); // 12:30 en México
  await page.goto('./');
  const card = page.getByTestId('grace-moments').getByRole('link', { name: /Hora de Gracia/ });
  await expect(card).toBeVisible({ timeout: 15000 });
  await expect(card).toContainText('Ahora · hasta las 13:00');
  // Mientras dura, la tarjeta abre el rezo guiado.
  await card.click();
  await expect(page.getByTestId('guide-step')).toHaveText(/^Paso 1 de \d+$/);
  const next = page.getByTestId('guide-next');
  for (let n = 0; n < 12 && !(await page.getByTestId('guide-intentions').isVisible()); n++) await next.click();
  await page.getByTestId('guide-intentions').getByRole('textbox').first().fill('Dejar la impaciencia');
  await next.click();
  await expect(page.getByTestId('guide-offer')).toContainText('Dejar la impaciencia');
  // Detalle del momento.
  await page.goto('./momento/?id=hora-de-gracia');
  await expect(page.getByRole('heading', { level: 1, name: 'Hora de Gracia' })).toBeVisible();
  await expect(page.getByTestId('moment-when')).toHaveText('Ahora · hasta las 13:00');
  await expect(page.getByTestId('moment-steps').locator('li')).toHaveCount(6);
  await expect(page.getByTestId('moment-guide')).toBeVisible();
  // Terminada, sigue 10 minutos.
  await page.clock.setFixedTime(new Date('2026-12-08T19:05:00Z'));
  await page.goto('./');
  await expect(page.getByTestId('grace-moments')).toContainText('Terminó a las 13:00', { timeout: 15000 });
  await ctx.close();
});

test('Momentos de gracia: fuera de fecha no hay tarjeta', async ({ browser }) => {
  const ctx = await browser.newContext({ timezoneId: 'America/Mexico_City' });
  await ctx.addInitScript(() => localStorage.setItem('bc.onboarding.v1', 'true'));
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2026-12-08T19:15:00Z')); // 13:15: pasaron más de 10 min
  await page.goto('./');
  await expect(page.getByTestId('home-date')).toBeVisible();
  await page.waitForTimeout(800);
  await expect(page.getByTestId('grace-moments')).toHaveCount(0);
  await ctx.close();
});
