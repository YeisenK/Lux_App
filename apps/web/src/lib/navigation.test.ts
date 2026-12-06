import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Guardia de arquitectura de información: toda ruta de `app/` debe estar en el mapa (docs/NAVEGACION.md)
// y tener algún enlace desde la interfaz (otro archivo de `src/` que la nombre). Ver docs/NAVEGACION.md.
const SRC = path.resolve(__dirname, '..');
const APP = path.join(SRC, 'app');
const DOC = readFileSync(path.resolve(SRC, '../../../docs/NAVEGACION.md'), 'utf8');

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const routes = walk(APP)
  .filter((f) => path.basename(f) === 'page.tsx')
  .map((f) => '/' + path.relative(APP, path.dirname(f)).split(path.sep).filter(Boolean).join('/'))
  .map((r) => (r === '/' ? '/' : r + '/'))
  .sort();

const sources = walk(SRC)
  .filter((f) => /\.(tsx?|ts)$/.test(f) && !/\.test\.tsx?$/.test(f))
  .map((f) => ({ file: f, text: readFileSync(f, 'utf8') }));

describe('navegación: todas las rutas son alcanzables y están documentadas', () => {
  it('hay rutas que comprobar', () => {
    expect(routes.length).toBeGreaterThan(30);
    expect(routes).toContain('/descubrir/');
    expect(routes).toContain('/guardados/');
  });

  it.each(routes)('%s aparece en docs/NAVEGACION.md', (r) => {
    expect(DOC.includes('`' + r) || DOC.includes('(' + r)).toBe(true);
  });

  it.each(routes.filter((r) => r !== '/'))('%s tiene un enlace desde la interfaz', (r) => {
    const own = path.join(APP, ...r.split('/').filter(Boolean)) + path.sep;
    const re = new RegExp(`["'\`]${r}`);
    const linked = sources.some((s) => !s.file.startsWith(own) && re.test(s.text));
    expect(linked, `ninguna pantalla enlaza a ${r}`).toBe(true);
  });
});
