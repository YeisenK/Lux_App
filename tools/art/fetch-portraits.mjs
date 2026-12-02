#!/usr/bin/env node
// Descarga los retratos de `portraits.mjs` (solo dominio público/CC0 de Wikimedia Commons), los convierte a WebP
// (≤ 320 px de ancho, ≤ 25 KB) en apps/web/public/portraits/<id>.webp y escribe
// tools/ingest/sources/portraits/fathers.json (id → { src, file, title, artist, year, license, sourceUrl }),
// que `pnpm --filter @bc/ingest fathers` fusiona en las fichas sin retrato propio.
//   node tools/art/fetch-portraits.mjs         # todo
//   node tools/art/fetch-portraits.mjs --meta  # solo metadatos y licencias
import { createRequire } from 'node:module';
import dns from 'node:dns';
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile, access, rename } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PORTRAITS } from './portraits.mjs';
dns.setDefaultResultOrder('ipv4first');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CACHE = join(ROOT, 'tools/art/.cache/portraits');
const OUT = join(ROOT, 'apps/web/public/portraits');
const DATA = join(ROOT, 'tools/ingest/sources/portraits/fathers.json');
const sharp = createRequire(join(ROOT, 'apps/web/package.json'))('sharp');
const UA = 'LuxContentBot/1.0 (catalogo catolico offline; https://github.com/YeisenK/Lux_App)';
const API = 'https://commons.wikimedia.org/w/api.php';
const WIDTH = 320;
const MAX_BYTES = 25 * 1024;
const META_ONLY = process.argv.includes('--meta');
const PD = /^(PD|Public domain|CC0)/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const exists = async (p) => { try { await access(p); return true; } catch { return false; } };
let last = 0;

async function getJson(url) {
  for (let t = 0; t < 6; t++) {
    const wait = 1500 - (Date.now() - last);
    if (wait > 0) await sleep(wait);
    last = Date.now();
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(45000) });
      if (res.status === 429 || res.status >= 500) { await sleep(Math.min(120000, 8000 * 2 ** t)); continue; }
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return await res.json();
    } catch (e) {
      if (/^\d{3} /.test(e.message)) throw e;
      await sleep(Math.min(120000, 5000 * 2 ** t));
    }
  }
  throw new Error(`Demasiados reintentos: ${url}`);
}

async function download(url, dest) {
  const wait = 3200 - (Date.now() - last);
  if (wait > 0) await sleep(wait);
  last = Date.now();
  await new Promise((resolve, reject) =>
    execFile('curl', ['-4', '-sS', '-f', '-L', '--max-time', '60', '--retry', '5', '--retry-delay', '10', '--retry-all-errors', '-A', UA, '-o', dest, url], (err, _o, se) => (err ? reject(new Error(se.trim() || err.message)) : resolve())),
  );
}

const txt = (v) => (v ?? '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').trim();

async function metadata(files) {
  const out = new Map();
  for (let i = 0; i < files.length; i += 10) {
    const q = new URLSearchParams({
      action: 'query', prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: String(WIDTH * 2),
      titles: files.slice(i, i + 10).map((f) => `File:${f}`).join('|'), format: 'json', formatversion: '2', redirects: '1',
    });
    const data = await getJson(`${API}?${q}`);
    const alias = new Map();
    for (const n of [...(data.query.normalized ?? []), ...(data.query.redirects ?? [])]) alias.set(n.to, n.from);
    for (const p of data.query.pages) {
      const from = alias.get(p.title) ?? p.title;
      const orig = (alias.get(from) ?? from).replace(/^File:/, '');
      const info = p.imageinfo?.[0];
      if (!info) { out.set(orig, null); continue; }
      const m = info.extmetadata ?? {};
      out.set(orig, { thumb: info.thumburl ?? info.url, page: info.descriptionurl, license: txt(m.LicenseShortName?.value), copyrighted: txt(m.Copyrighted?.value) });
    }
  }
  return out;
}

async function encode(buf, focus) {
  const [fx, fy] = focus.split(' ').map((s) => parseFloat(s) / 100);
  const { data, info } = await sharp(buf).rotate().resize({ width: WIDTH, withoutEnlargement: true }).toBuffer({ resolveWithObject: true });
  // Recorte a 4:5 como máximo alrededor del foco.
  const maxH = Math.round(info.width * 1.25);
  let pipe = sharp(data);
  if (info.height > maxH) {
    const top = Math.round(Math.min(Math.max(fy * info.height - maxH / 2, 0), info.height - maxH));
    pipe = pipe.extract({ left: 0, top, width: info.width, height: maxH });
  }
  const base = await pipe.toBuffer();
  let q = 74, webp;
  do { webp = await sharp(base).webp({ quality: q, effort: 6 }).toBuffer(); q -= 4; } while (webp.length > MAX_BYTES && q > 30);
  for (let w = Math.round(info.width * 0.9); webp.length > MAX_BYTES && w >= 160; w = Math.round(w * 0.9)) {
    webp = await sharp(base).resize({ width: w }).webp({ quality: 40, effort: 6 }).toBuffer();
  }
  void fx;
  return webp;
}

const meta = await metadata([...new Set(PORTRAITS.map((p) => p.file))]);
let bad = 0;
for (const p of PORTRAITS) {
  const m = meta.get(p.file);
  if (!m) { console.error(`NO ENCONTRADO: ${p.file}`); bad++; continue; }
  const ok = PD.test(m.license) || m.copyrighted === 'False';
  console.log(`${ok ? 'PD ' : 'XX '} ${p.id.padEnd(26)} ${m.license}`);
  if (!ok) bad++;
}
if (bad) { console.error(`\n${bad} retratos sin dominio público verificado; se detiene.`); process.exit(1); }
if (META_ONLY) process.exit(0);

await mkdir(CACHE, { recursive: true });
await mkdir(OUT, { recursive: true });
await mkdir(dirname(DATA), { recursive: true });
const data = {};
let total = 0;
for (const p of PORTRAITS) {
  const m = meta.get(p.file);
  const raw = join(CACHE, `${p.id}.img`);
  if (!(await exists(raw))) { await download(m.thumb, raw + '.part'); await rename(raw + '.part', raw); }
  const webp = await encode(await readFile(raw), p.focus ?? '50% 30%');
  await writeFile(join(OUT, `${p.id}.webp`), webp);
  total += webp.length;
  console.log(`${p.id}.webp ${(webp.length / 1024).toFixed(1)} KB`);
  data[p.id] = {
    src: `/portraits/${p.id}.webp`, file: p.file, title: p.title, artist: p.artist,
    ...(p.year ? { year: p.year } : {}), license: m.license, sourceUrl: m.page,
  };
}
await writeFile(DATA, JSON.stringify(data, null, 2) + '\n');
console.log(`Total: ${(total / 1024).toFixed(0)} KB en ${Object.keys(data).length} retratos`);
