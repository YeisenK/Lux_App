#!/usr/bin/env node
/**
 * Genera los fondos de pantalla descargables (no se incluyen en el APK):
 *   content/wallpapers/<id>.jpg           1440×3120 (Galaxy S Ultra), JPEG
 *   content/wallpapers/thumbs/<id>.webp   360×780, vista previa del catálogo
 *   content/wallpapers/wallpapers.json    catálogo (metadatos, licencia, sha256, bytes)
 * Solo acepta Public domain / CC0 y originales que permitan el recorte sin ampliar.
 *   node tools/wallpapers/fetch-wallpapers.mjs [id…]
 */
import dns from 'node:dns';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WALLPAPERS, CATEGORIES } from './catalog.mjs';

dns.setDefaultResultOrder('ipv4first');
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const sharp = require(path.join(root, 'apps/web/node_modules/sharp'));
const OUT = path.join(root, 'content/wallpapers');
const CACHE = path.join(here, '.cache');
const W = 1440, H = 3120, TW = 360, TH = 780;
const UA = 'LuxApp-wallpapers/1.0 (https://github.com/YeisenK/Lux_App)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const only = new Set(process.argv.slice(2));

async function get(url, tries = 6) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA } });
      if (r.ok) return r;
      if (r.status !== 429 && r.status < 500) throw new Error(`${r.status} ${url}`);
    } catch (e) {
      if (i >= tries || !/fetch failed|429|50\d/.test(String(e))) throw e;
    }
    await sleep(5000 * 2 ** i);
  }
}

async function meta(file, width) {
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({ action: 'query', format: 'json', titles: 'File:' + file, prop: 'imageinfo', iiprop: 'size|url|extmetadata', iiextmetadatafilter: 'LicenseShortName', ...(width ? { iiurlwidth: String(width) } : {}) }).forEach(([k, v]) => u.searchParams.set(k, v));
  const j = await (await get(u)).json();
  const ii = Object.values(j.query.pages)[0].imageinfo?.[0];
  if (!ii) throw new Error('No existe en Commons: ' + file);
  return ii;
}

await mkdir(path.join(OUT, 'thumbs'), { recursive: true });
await mkdir(CACHE, { recursive: true });
const prev = existsSync(path.join(OUT, 'wallpapers.json')) ? JSON.parse(await readFile(path.join(OUT, 'wallpapers.json'), 'utf8')) : { items: [] };
const items = [];
const known = new Set(WALLPAPERS.map((w) => w.id));
for (const w of WALLPAPERS) {
  const old = prev.items.find((x) => x.id === w.id);
  const jpg = path.join(OUT, `${w.id}.jpg`);
  if (old && existsSync(jpg) && !only.size) { items.push({ ...old, ...pick(w, old) }); continue; }
  if (only.size && !only.has(w.id) && old) { items.push({ ...old, ...pick(w, old) }); continue; }
  const info = await meta(w.file);
  const lic = info.extmetadata?.LicenseShortName?.value ?? '';
  if (!/^(Public domain|CC0)/.test(lic)) throw new Error(`${w.id}: licencia no admitida (${lic})`);
  // Recorte vertical 1440:3120 dentro del original, sin ampliar.
  const r = W / H;
  const ch = Math.min(info.height, info.width / r) / (w.zoom ?? 1);
  // `maxUpscale` (opcional, máx. 1,15): ampliación mínima permitida para obras únicas algo por debajo de 3120 px.
  const up = Math.min(w.maxUpscale ?? 1, 1.15);
  if (ch * up < H || ch * r * up < W) throw new Error(`${w.id}: resolución insuficiente (${info.width}×${info.height})`);
  const scale = H / ch;
  const tw = Math.min(info.width, Math.ceil(info.width * scale) + 2);
  const cached = path.join(CACHE, `${w.id}-${tw}.jpg`);
  if (!existsSync(cached)) {
    const src = tw < info.width ? (await meta(w.file, tw)).thumburl : info.url;
    const buf = Buffer.from(await (await get(src)).arrayBuffer());
    await writeFile(cached, buf);
    await sleep(5000);
  }
  const img = sharp(cached, { limitInputPixels: false }).rotate();
  const m = await img.metadata();
  const cropH = Math.floor(Math.min(m.height, m.width / r) / (w.zoom ?? 1));
  const cropW = Math.floor(cropH * r);
  const [fx, fy] = w.focus ?? [50, 50];
  const left = Math.max(0, Math.min(m.width - cropW, Math.round((m.width * fx) / 100 - cropW / 2)));
  const top = Math.max(0, Math.min(m.height - cropH, Math.round((m.height * fy) / 100 - cropH / 2)));
  const out = await sharp(cached, { limitInputPixels: false }).rotate().extract({ left, top, width: cropW, height: cropH }).resize(W, H, { fit: 'fill', kernel: 'lanczos3' }).jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer();
  await writeFile(jpg, out);
  await sharp(out).resize(TW, TH).webp({ quality: 72 }).toFile(path.join(OUT, 'thumbs', `${w.id}.webp`));
  items.push({
    id: w.id, category: w.cat, title: w.title, artist: w.artist, year: w.year,
    license: lic, sourceUrl: info.descriptionurl ?? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(w.file.replace(/ /g, '_'))}`,
    file: `${w.id}.jpg`, thumb: `thumbs/${w.id}.webp`, width: W, height: H,
    bytes: out.length, sha256: createHash('sha256').update(out).digest('hex'),
  });
  console.log(`✓ ${w.id} ${(out.length / 1024).toFixed(0)} KB (original ${info.width}×${info.height})`);
}
function pick(w, old) {
  return { category: w.cat, title: w.title, artist: w.artist, year: w.year };
}
const catalog = { format: 1, generatedAt: new Date().toISOString().slice(0, 10), width: W, height: H, categories: CATEGORIES, items };
await writeFile(path.join(OUT, 'wallpapers.json'), JSON.stringify(catalog, null, 1) + '\n');
const total = items.reduce((a, b) => a + b.bytes, 0);
console.log(`${items.length} fondos, ${(total / 1048576).toFixed(1)} MB`);
