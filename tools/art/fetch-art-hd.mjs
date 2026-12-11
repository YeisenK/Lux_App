#!/usr/bin/env node
// Versiones de alta resolución (hasta 1600 px de ancho) de los cuadros de apps/web/public/art/ y de los retratos de
// apps/web/public/portraits/, para la web de escritorio (ver apps/web/src/lib/artHd.ts). Mismo archivo de Commons y
// MISMO recorte que la versión normal (geometry.mjs, la misma que fetch-art.mjs; y la de fetch-portraits.mjs), a más resolución:
//   apps/web/public-hd/art/<nombre>.webp   y   apps/web/public-hd/portraits/<id>.webp
// Con NEXT_PUBLIC_ART_HD=1 el build de la web copia public-hd/ a out/ (scripts/copy-art-hd.mjs); el APK no lo incluye.
// Uso:
//   node tools/art/fetch-art-hd.mjs            # descarga lo que falte (reanuda; no repite lo ya generado) y regenera el índice
//   node tools/art/fetch-art-hd.mjs --index    # solo regenera apps/web/src/lib/artHd.generated.ts a partir de public-hd/ (sin red)
// Reglas con Wikimedia: User-Agent descriptivo sin datos personales, peticiones en serie con pausa, Retry-After/429 respetados,
// caché en tools/art/.cache-hd/ (ignorada por git) para reanudar. Si no hay versión mayor que la normal, no se genera HD.
import { createRequire } from 'node:module';
import dns from 'node:dns';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, access, rename, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATALOG } from './catalog.mjs';
import { PORTRAITS } from './portraits.mjs';
import { cropBox } from './geometry.mjs';
dns.setDefaultResultOrder('ipv4first');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CACHE = join(ROOT, 'tools/art/.cache-hd');
const WEB = join(ROOT, 'apps/web');
const OUT = join(WEB, 'public-hd');
const INDEX_TS = join(WEB, 'src/lib/artHd.generated.ts');
const sharp = createRequire(join(WEB, 'package.json'))('sharp');

const UA = 'LuxArtFetcher/1.0 (https://github.com/YeisenK/Lux_App)';
const API = 'https://commons.wikimedia.org/w/api.php';
const ART_WIDTH = 1600; // `hdWidth` en el catálogo lo sube (2400) para las obras fijas de las tarjetas grandes de Inicio
const PORTRAIT_WIDTH = 640;
const MIN_GAIN = 1.3; // solo se genera HD si es al menos 1,3 veces más ancha que la normal
const PAUSE = 2000; // ms mínimos entre peticiones
const INDEX_ONLY = process.argv.includes('--index');
// --only=a,b: regenera solo esos (nombre sin .webp), aunque ya existan (p. ej. tras cambiar su archivo, `focus` o `face`).
const ONLY = new Set((process.argv.find((a) => a.startsWith('--only='))?.slice(7) ?? '').split(',').filter(Boolean));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const exists = async (p) => { try { await access(p); return true; } catch { return false; } };
const slug = (key) => key.replace(/[:/]/g, '-');
let last = 0;

async function request(url, asJson) {
  for (let t = 0; t < 8; t++) {
    const wait = PAUSE - (Date.now() - last);
    if (wait > 0) await sleep(wait);
    last = Date.now();
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(90000) });
      if (res.status === 429 || res.status >= 500) {
        const ra = Number(res.headers.get('retry-after'));
        const ms = Math.min(600000, (Number.isFinite(ra) && ra > 0 ? ra * 1000 : 10000 * 2 ** t));
        console.error(`${res.status}: espera ${Math.round(ms / 1000)} s`);
        await sleep(ms);
        continue;
      }
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return asJson ? await res.json() : Buffer.from(await res.arrayBuffer());
    } catch (e) {
      if (/^\d{3} /.test(e.message)) throw e;
      await sleep(Math.min(120000, 5000 * 2 ** t));
    }
  }
  throw new Error(`Demasiados reintentos: ${url}`);
}

// Tareas: cuadros (nombre = clave principal) y retratos (id).
const tasks = [
  // Las obras con `cut` salen de un detalle de la foto: no tienen resolución para una versión HD.
  ...CATALOG.filter((c) => !c.cut).map((c) => ({ kind: 'art', name: slug(c.keys[0]), file: c.file, focus: c.focus, face: c.face, width: c.hdWidth ?? ART_WIDTH })),
  ...PORTRAITS.map((p) => ({ kind: 'portraits', name: p.id, file: p.file, focus: p.focus ?? '50% 30%', width: PORTRAIT_WIDTH })),
];
const dirOf = (t) => join(OUT, t.kind);
const destOf = (t) => join(dirOf(t), `${t.name}.webp`);
const normalOf = (t) => join(WEB, 'public', t.kind, `${t.name}.webp`);

async function metadata(files) {
  const MC = join(CACHE, 'meta.json');
  const cached = (await exists(MC)) ? JSON.parse(await readFile(MC, 'utf8')) : {};
  const todo = files.filter((f) => !(f in cached));
  for (let i = 0; i < todo.length; i += 40) {
    const chunk = todo.slice(i, i + 40);
    const q = new URLSearchParams({
      action: 'query', prop: 'imageinfo', iiprop: 'url|size', iiurlwidth: String(ART_WIDTH),
      titles: chunk.map((f) => `File:${f}`).join('|'), format: 'json', formatversion: '2', redirects: '1',
    });
    const data = await request(`${API}?${q}`, true);
    const alias = new Map();
    for (const n of [...(data.query.normalized ?? []), ...(data.query.redirects ?? [])]) alias.set(n.to, n.from);
    for (const p of data.query.pages) {
      const from = alias.get(p.title) ?? p.title;
      const orig = (alias.get(from) ?? from).replace(/^File:/, '');
      const info = p.imageinfo?.[0];
      cached[orig] = info ? { url: info.url, thumb: info.thumburl ?? null, width: info.width, height: info.height } : null;
    }
    await mkdir(CACHE, { recursive: true });
    await writeFile(MC, JSON.stringify(cached));
  }
  return cached;
}

// Misma geometría que `encode` de fetch-art.mjs (geometry.mjs: recorte entre 4:3 y 4:5 alrededor del foco y la cara), pero a `target` px de ancho.
async function encode(buf, focus, target, portrait, face) {
  const { data, info } = await sharp(buf).rotate().resize({ width: target, withoutEnlargement: true }).toBuffer({ resolveWithObject: true });
  const box = cropBox(info.width, info.height, focus, face, portrait);
  let pipeline = sharp(data);
  if (box.mode === 'v') pipeline = pipeline.extract({ left: 0, top: box.top, width: box.width, height: box.height });
  else if (box.mode === 'h') {
    const wide = await sharp(data).resize({ height: box.height }).toBuffer();
    pipeline = sharp(wide).extract({ left: box.left, top: 0, width: box.width, height: box.height });
  }
  const cropped = await pipeline.toBuffer();
  let q = 80, webp;
  do { webp = await sharp(cropped).webp({ quality: q, effort: 6 }).toBuffer(); q -= 4; } while (webp.length > (target > ART_WIDTH ? 1100 : 650) * 1024 && q > 56);
  return webp;
}

async function writeIndex() {
  const rows = { art: {}, portraits: {} };
  for (const kind of ['art', 'portraits']) {
    let names = [];
    try { names = (await readdir(join(OUT, kind))).filter((f) => f.endsWith('.webp')).sort(); } catch { /* sin HD aún */ }
    for (const f of names) {
      const name = f.slice(0, -5);
      const [hd, normal] = await Promise.all([sharp(join(OUT, kind, f)).metadata(), sharp(join(WEB, 'public', kind, f)).metadata().catch(() => null)]);
      if (normal) rows[kind][name] = [normal.width, hd.width];
    }
  }
  const fmt = (o) => `{\n${Object.entries(o).map(([k, v]) => `  ${JSON.stringify(k)}: [${v[0]}, ${v[1]}],`).join('\n')}\n}`;
  const src = `// GENERADO por \`node tools/art/fetch-art-hd.mjs\`; no editar a mano.
// Obras con versión HD en apps/web/public-hd/: nombre del archivo (sin .webp) → [ancho de la normal, ancho de la HD].

/** Cuadros (public/art/<nombre>.webp ↔ public-hd/art/<nombre>.webp). */
export const ART_HD: Record<string, [number, number]> = ${fmt(rows.art)};

/** Retratos (public/portraits/<id>.webp ↔ public-hd/portraits/<id>.webp). */
export const PORTRAIT_HD: Record<string, [number, number]> = ${fmt(rows.portraits)};
`;
  await writeFile(INDEX_TS, src);
  console.log(`Índice: ${Object.keys(rows.art).length} cuadros y ${Object.keys(rows.portraits).length} retratos con HD`);
}

if (INDEX_ONLY) { await writeIndex(); process.exit(0); }

await mkdir(CACHE, { recursive: true });
const meta = await metadata([...new Set(tasks.map((t) => t.file))]);
let made = 0, skipped = 0, total = 0;
const noHd = [];
for (const t of tasks) {
  const dest = destOf(t);
  if (ONLY.size && !ONLY.has(t.name)) { skipped++; continue; }
  if (!ONLY.has(t.name) && (await exists(dest))) { skipped++; continue; }
  const m = meta[t.file];
  if (!m) { console.error(`SIN METADATOS: ${t.name}`); noHd.push(`${t.name} (sin metadatos)`); continue; }
  const normal = await sharp(normalOf(t)).metadata();
  const target = Math.min(t.width, m.width);
  if (target < normal.width * MIN_GAIN) { console.log(`sin versión mayor: ${t.name} (fuente ${m.width} px, normal ${normal.width} px)`); noHd.push(`${t.name} (fuente ${m.width} px)`); continue; }
  // La caché lleva una huella del archivo de Commons: si la obra cambia de archivo, se descarga de nuevo.
  const raw = join(CACHE, `${t.kind}-${t.name}-${createHash('sha1').update(`${t.file}@${t.width}`).digest('hex').slice(0, 8)}.img`);
  if (!(await exists(raw))) {
    // Para más de 1600 px: el original si no es enorme; si no, la miniatura estándar de 3840 px.
    const url = t.width > ART_WIDTH ? (m.width > 4000 && m.thumb ? m.thumb.replace(/\/\d+px-/, '/3840px-') : m.url) : (m.thumb ?? m.url);
    try { await writeFile(raw + '.part', await request(url, false)); await rename(raw + '.part', raw); }
    catch (e) { console.error(`FALLO ${t.name}: ${e.message}`); noHd.push(`${t.name} (descarga fallida)`); continue; }
  }
  const webp = await encode(await readFile(raw), t.focus, t.width, t.kind === 'portraits', t.face);
  const hd = await sharp(webp).metadata();
  const dA = Math.abs(hd.width / hd.height - normal.width / normal.height) / (normal.width / normal.height);
  if (dA > 0.03) console.error(`AVISO encuadre ${t.name}: proporción HD ${(hd.width / hd.height).toFixed(3)} vs normal ${(normal.width / normal.height).toFixed(3)}`);
  await mkdir(dirOf(t), { recursive: true });
  await writeFile(dest, webp);
  made++; total += webp.length;
  console.log(`${t.kind}/${t.name}.webp ${hd.width}x${hd.height} ${(webp.length / 1024).toFixed(0)} KB`);
}
console.log(`Generadas ${made} (${(total / 1048576).toFixed(1)} MB), ya existentes ${skipped}, sin HD ${noHd.length}`);
if (noHd.length) console.log('Sin HD:\n  ' + noHd.join('\n  '));
await writeIndex();
