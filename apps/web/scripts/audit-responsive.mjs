// Auditoría de responsive: recorre las rutas en varios anchos, mide desbordamientos horizontales y guarda capturas.
//   BASE=http://localhost:4433/lux OUT=/ruta node scripts/audit-responsive.mjs [ancho,ancho…]
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = (process.env.BASE ?? 'http://localhost:4403').replace(/\/$/, '');
const OUT = process.env.OUT ?? '/tmp/audit-responsive';
const WIDTHS = (process.argv[2] ?? '360,390,768,1024,1280,1920').split(',').map(Number);
const HEIGHT = { 360: 780, 390: 844, 768: 1024, 1024: 768, 1280: 800, 1920: 1080 };
const ROUTES = (process.env.ROUTES ?? '/,/orar/,/descubrir/,/mas/,/biblioteca/,/buscar/,/calendario/,/catecismo/,/comparar/,/confesion/,/cuenta/,/descargas/,/diario/,/diccionario/,/documentos/,/examen/,/fondos/,/formacion/,/fuentes/,/galeria/,/guardados/,/historia/,/horas/,/hoy/,/itinerario/,/latin/,/leer/,/marcadores/,/misa/,/novenas/,/oraciones/,/oraciones/santos/,/padres/,/rezar/,/rosario/,/rosario/historial/,/rutinas/,/santuarios/,/via-crucis/,/via-lucis/,/adoracion/,/ajustes/,/entrar/,/registro/,/recuperar/').split(',');

mkdirSync(OUT, { recursive: true });
const b = await chromium.launch();

async function newPage(w) {
  const ctx = await b.newContext({ viewport: { width: w, height: HEIGHT[w] ?? 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    localStorage.setItem('bc.onboarding.v1', 'true');
    localStorage.setItem('bc.guest.v1', '1');
  });
  return ctx.newPage();
}

const measure = () => {
  const vw = document.documentElement.clientWidth;
  const doc = document.documentElement.scrollWidth - vw;
  // Elementos que se salen por la derecha y no están dentro de un contenedor con scroll horizontal propio.
  const scrollable = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX) && p !== document.body && p !== document.documentElement) return true; } return false; };
  const bad = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right > vw + 1 || r.left < -1) {
      if (scrollable(el)) continue;
      const s = getComputedStyle(el);
      if (s.position === 'fixed' && (r.left < -1)) continue;
      bad.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${String(el.className).split(' ').slice(0, 3).join('.')} [${Math.round(r.left)}→${Math.round(r.right)}] «${(el.textContent ?? '').trim().slice(0, 40)}»`);
    }
  }
  // Textos cortados con … que no deberían (solo se informa la cantidad)
  return { doc, bad: bad.slice(0, 6), nbad: bad.length };
};

const report = [];
const details = new Map();
for (const w of WIDTHS) {
  const p = await newPage(w);
  for (let i = 0; i < ROUTES.length + details.size; i++) {
    const r = i < ROUTES.length ? ROUTES[i] : [...details.keys()][i - ROUTES.length];
    const url = details.get(r) ?? BASE + r;
    try {
      await p.goto(url, { waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(1800);
    } catch (e) { report.push({ w, r, error: String(e).slice(0, 120) }); continue; }
    const m = await p.evaluate(measure);
    if (w === WIDTHS[0]) {
      // Rutas de detalle: el primer enlace con consulta de cada ruta (/santo/?id=…, /oracion/?id=…)
      const hrefs = await p.evaluate(() => [...document.querySelectorAll('a[href*="?"]')].map((a) => a.getAttribute('href')));
      for (const h of hrefs) {
        if (!h || !h.startsWith('/')) continue;
        const u = new URL(h, 'http://x');
        const key = u.pathname.replace(/^\/lux/, '');
        if (!ROUTES.includes(key) && !details.has(key) && details.size < 30) details.set(key, BASE.replace(/\/lux$/, '') + h);
      }
    }
    const name = `${w}-${r.replace(/\//g, '_') || 'home'}.png`;
    await p.screenshot({ path: `${OUT}/${name}` });
    report.push({ w, r, doc: m.doc, nbad: m.nbad, bad: m.bad });
    if (m.doc > 0 || m.nbad) console.log(`${w}px ${r}: desborde ${m.doc}px, ${m.nbad} elementos\n   ${m.bad.join('\n   ')}`);
  }
  await p.context().close();
}
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
console.log(`\n${report.length} pantallas; con problemas: ${report.filter((x) => x.doc > 0 || x.nbad).length}`);
await b.close();
