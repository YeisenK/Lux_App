// Copia las versiones HD de los cuadros (apps/web/public-hd/{art,portraits}) a out/{art-hd,portraits-hd}/.
// Solo actúa con NEXT_PUBLIC_ART_HD=1 (web de escritorio); sin ella no hace nada y el APK no crece.
// Los nombres de ruta coinciden con los que arma src/lib/artHd.ts.
import { cp, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.env.NEXT_PUBLIC_ART_HD !== '1') {
  console.log('copy-art-hd: NEXT_PUBLIC_ART_HD no es 1; no se copian las imágenes HD.');
  process.exit(0);
}
const web = fileURLToPath(new URL('..', import.meta.url));
let files = 0;
let bytes = 0;
for (const kind of ['art', 'portraits']) {
  const src = join(web, 'public-hd', kind);
  const dest = join(web, 'out', `${kind}-hd`);
  try { await stat(src); } catch { console.warn(`copy-art-hd: no existe ${src}; se omite.`); continue; }
  await cp(src, dest, { recursive: true });
  for (const f of await readdir(dest)) { files++; bytes += (await stat(join(dest, f))).size; }
}
console.log(`copy-art-hd: ${files} archivos, ${(bytes / 1048576).toFixed(1)} MiB en out/art-hd y out/portraits-hd`);
