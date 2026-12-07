// Comprueba la selección de cuadros HD en una compilación servida (ver tools/art/fetch-art-hd.mjs). Uso:
//   BASE=http://127.0.0.1:4660/lux EXPECT=hd SHOTS=/ruta/capturas TAG=despues node scripts/check-art-hd.mjs
// EXPECT=hd: con escritorio 1280×800 a dpr 2 las imágenes grandes (tarjeta hero, modal de la Galería) cargan la HD
//   (`currentSrc` con /art-hd/) y con móvil 400×860 a dpr 1 ninguna imagen (ni las grandes) la pide.
// EXPECT=normal: ninguna imagen carga HD (compilación sin NEXT_PUBLIC_ART_HD). Termina con código 1 si algo no cumple.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const base = (process.env.BASE ?? 'http://127.0.0.1:4660').replace(/\/$/, '');
const expectHd = (process.env.EXPECT ?? 'hd') === 'hd';
const shots = process.env.SHOTS;
const tag = process.env.TAG ?? 'x';
if (shots) await mkdir(shots, { recursive: true });

const browser = await chromium.launch();
let bad = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok   ' : 'FALLO'} ${msg}`); if (!ok) bad++; };

// La bienvenida (modal de primer uso) tapa la pantalla: se cierra con «Empezar».
async function go(page, url) {
  await page.goto(url, { waitUntil: 'load' });
  const start = page.getByRole('button', { name: 'Empezar' });
  if (await start.isVisible({ timeout: 2500 }).catch(() => false)) await start.click();
  await page.waitForTimeout(500);
}

async function arts(page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(800);
  return page.$$eval('img[data-art-img]', (els) => els.map((e) => ({ src: e.getAttribute('src'), cur: e.currentSrc, w: e.naturalWidth, cw: e.clientWidth, hasSrcset: !!e.getAttribute('srcset') })));
}

async function run(name, viewport, dpr, fn) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await fn(page);
  await ctx.close();
  void name;
}

// Escritorio, dpr 2: las tarjetas hero cargan la HD; las miniaturas no.
await run('escritorio', { width: 1280, height: 800 }, 2, async (page) => {
  await go(page, `${base}/`);
  const list = await arts(page);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-escritorio-inicio.png` });
  const big = list.filter((i) => i.cw >= 500);
  const small = list.filter((i) => i.cw < 300);
  console.log(`inicio 1280x800@2: ${list.length} imágenes de arte (${big.length} grandes, ${small.length} pequeñas)`);
  check(big.length > 0, 'hay al menos una imagen grande en el inicio');
  for (const i of big) check(expectHd ? /\/art-hd\//.test(i.cur) || !i.hasSrcset : !/-hd\//.test(i.cur), `grande ${i.cur.split('/').pop()} -> ${i.cur.includes('-hd/') ? 'HD' : 'normal'} (${i.w}px)`);
  if (expectHd) check(big.some((i) => i.cur.includes('/art-hd/')), 'alguna imagen grande carga la HD');
  for (const i of small) if (/-hd\//.test(i.cur)) check(false, `miniatura pidió HD: ${i.cur}`);
  check(!small.some((i) => /-hd\//.test(i.cur)), 'las miniaturas del inicio no piden HD');

  await go(page, `${base}/galeria/`);
  const grid = await arts(page);
  check(!grid.some((i) => /-hd\//.test(i.cur)), `la cuadrícula de la Galería (${grid.length}) no pide HD`);
  await page.locator('[data-testid="gallery-grid"] button').first().click();
  await page.waitForTimeout(1500);
  const modal = await page.$eval('[role="dialog"] img', (e) => ({ cur: e.currentSrc, w: e.naturalWidth })).catch(() => null);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-escritorio-galeria-modal.png` });
  if (modal) check(expectHd ? /\/art-hd\//.test(modal.cur) : !/-hd\//.test(modal.cur), `modal de la Galería -> ${modal.cur.split('/').pop()} (${modal.w}px)`);
  else check(false, 'no se encontró la imagen del modal de la Galería');

  await go(page, `${base}/novenas/`);
  const nov = await arts(page);
  check(!nov.some((i) => /-hd\//.test(i.cur)), `las tarjetas pequeñas de Novenas (${nov.length}) no piden HD en escritorio`);
});

// Móvil 400×860, dpr 1: nada pide HD.
await run('móvil', { width: 400, height: 860 }, 1, async (page) => {
  for (const p of ['/', '/novenas/', '/galeria/']) {
    await go(page, `${base}${p}`);
    const list = await arts(page);
    if (shots && p === '/') await page.screenshot({ path: `${shots}/${tag}-movil-inicio.png` });
    check(!list.some((i) => /-hd\//.test(i.cur)), `móvil dpr 1 ${p}: ${list.length} imágenes, ninguna HD`);
  }
});

await browser.close();
process.exit(bad ? 1 : 0);
