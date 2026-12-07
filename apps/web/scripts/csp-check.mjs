// Comprueba que las páginas principales cargan SIN violaciones de CSP cuando la política de producción
// (apps/api/hostinger/root.htaccess) se sirve como cabecera. Uso:
//   BASE=http://127.0.0.1:8099 node scripts/csp-check.mjs
// Simula una sesión (la API se responde desde el propio script: ninguna llamada sale a internet salvo los orígenes de la CSP,
// que se interceptan y devuelven vacío). Termina con código 1 si hay alguna violación.
import { chromium } from '@playwright/test';

const base = process.env.BASE ?? 'http://127.0.0.1:8099';
const PAGES = (process.env.PAGES ?? '/ /entrar/ /registro/ /recuperar/ /restablecer/?token=abc /verificar/?token=abc /cuenta/ /hoy/ /leer/ /buscar/ /biblioteca/ /descargas/ /fondos/ /santuarios/ /padres/ /galeria/ /diario/ /rosario/ /novenas/ /formacion/ /ajustes/ /fuentes/ /calendario/ /documentos/').split(/\s+/);

const browser = await chromium.launch();
const ctx = await browser.newContext({ serviceWorkers: 'block' });
const user = { id: 1, email: 'prueba@example.com', name: 'Prueba', verified: true, createdAt: '2026-01-01T00:00:00Z' };
await ctx.route('**/api/**', (r) => {
  const u = new URL(r.request().url());
  const json = (b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
  if (u.pathname.endsWith('/auth/me')) return json({ user });
  if (u.pathname.endsWith('/sync')) return json(r.request().method() === 'GET' ? { records: [], rev: 0, more: false } : { rev: 0, applied: 0, rejected: [] });
  return json({});
});
// Orígenes externos permitidos por la CSP: se atienden en local (vacío) para no depender de internet.
await ctx.route(/^https:\/\/(raw\.githubusercontent\.com|cdn\.jsdelivr\.net|commons\.wikimedia\.org|upload\.wikimedia\.org|thumb\.wikimedia\.org|tile\.openstreetmap\.org)\//, (r) => r.fulfill({ status: 404, body: '' }));
// Cualquier otro origen externo se aborta (y, si la CSP está bien, ni se intenta: lo bloquea antes).
await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => r.abort());

let bad = 0;
for (const p of PAGES) {
  const page = await ctx.newPage();
  const violations = [];
  const errors = [];
  await page.exposeFunction('__csp', (v) => violations.push(v));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => window.__csp(`${e.violatedDirective} ${e.blockedURI} ${e.sourceFile ?? ''}:${e.lineNumber ?? ''}`));
  });
  page.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy|Refused to/i.test(m.text())) errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e).slice(0, 200)}`));
  await page.goto(base + p, { waitUntil: 'load' }).catch((e) => errors.push(`goto: ${e.message}`));
  await page.waitForTimeout(1500);
  const h1 = await page.locator('h1, h2').first().textContent({ timeout: 1000 }).catch(() => null);
  const all = [...new Set([...violations, ...errors.filter((e) => /Content Security|Refused/.test(e))])];
  console.log(`${all.length ? 'FALLO' : 'ok   '} ${p}  [${(h1 ?? '').trim().slice(0, 40)}]${all.length ? '\n   ' + all.join('\n   ') : ''}`);
  if (all.length) bad++;
  await page.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
