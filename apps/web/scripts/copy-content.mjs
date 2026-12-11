// Copia el contenido descargable (content/catalog.json, content/packs/, content/wallpapers/, content/saints/) a out/content/
// para servirlo desde el propio sitio. Solo actúa si NEXT_PUBLIC_CONTENT_BASE está definida (ver src/lib/content.ts);
// sin ella no hace nada (el APK y el desarrollo siguen usando GitHub). No copia drafts/ ni README.
import { existsSync } from 'node:fs';
import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const src = join(root, 'content');
const dest = join(fileURLToPath(new URL('..', import.meta.url)), 'out', 'content');

if (!(process.env.NEXT_PUBLIC_CONTENT_BASE ?? '').trim()) {
  console.log('copy-content: NEXT_PUBLIC_CONTENT_BASE vacía; no se copia el contenido.');
  process.exit(0);
}
try {
  await stat(join(src, 'catalog.json'));
} catch {
  console.error(`copy-content: no existe ${join(src, 'catalog.json')}`);
  process.exit(1);
}

await rm(dest, { recursive: true, force: true });
await mkdir(dest, { recursive: true });
const skip = (p) => /(^|[\\/])(README\.md|drafts)([\\/]|$)/i.test(p) || /\.(md|map)$/i.test(p);
await cp(join(src, 'catalog.json'), join(dest, 'catalog.json'));
for (const dir of ['packs', 'wallpapers']) await cp(join(src, dir), join(dest, dir), { recursive: true, filter: (s) => !skip(s) });
// Fichas ampliadas del santoral (content/saints/, con su img/); solo si existen.
if (existsSync(join(src, 'saints'))) await cp(join(src, 'saints'), join(dest, 'saints'), { recursive: true, filter: (s) => !skip(s) });

let files = 0;
let bytes = 0;
(async function walk(d) {
  for (const e of await readdir(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) await walk(p);
    else (files++, (bytes += (await stat(p)).size));
  }
})(dest).then(() => console.log(`copy-content: ${files} archivos, ${(bytes / 1048576).toFixed(1)} MiB en out/content/`));
