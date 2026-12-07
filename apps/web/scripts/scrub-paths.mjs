// Quita de out/ las rutas absolutas de la máquina de compilación (p. ej. el `createRequire("file:///…")` que webpack
// deja dentro de pdf.js): no son un secreto, pero no deben publicarse. Se ejecuta antes de generar el manifiesto del service worker.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const out = resolve('out');
const roots = [...new Set([resolve('../..'), resolve('.'), process.env.HOME].filter((p) => p && p.length > 4 && p !== '/'))].sort((a, b) => b.length - a.length);
let files = 0;
async function walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) await walk(p);
    else if (/\.(js|css|html|txt|json|webmanifest|svg)$/.test(e.name)) {
      const s = await readFile(p, 'utf8');
      let t = s;
      for (const r of roots) t = t.split(r).join('/build');
      if (t !== s) {
        await writeFile(p, t);
        files++;
      }
    }
  }
}
await walk(out);
console.log(`scrub-paths: ${files} archivo(s) saneados`);
