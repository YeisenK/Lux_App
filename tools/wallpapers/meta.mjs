#!/usr/bin/env node
/** Comprueba en Commons licencia, autor, fecha y tamaño de cada fondo del catálogo. */
import dns from 'node:dns';
import { WALLPAPERS } from './catalog.mjs';
dns.setDefaultResultOrder('ipv4first');
const UA = 'LuxApp-wallpapers/1.0 (https://github.com/YeisenK/Lux_App)';
const strip = (h) => (h ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 90);
for (let i = 0; i < WALLPAPERS.length; i += 20) {
  const chunk = WALLPAPERS.slice(i, i + 20);
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({ action: 'query', format: 'json', titles: chunk.map((w) => 'File:' + w.file).join('|'), prop: 'imageinfo', iiprop: 'size|extmetadata|url', iiextmetadatafilter: 'LicenseShortName|Artist|DateTimeOriginal|ObjectName|Credit' }).forEach(([k, v]) => u.searchParams.set(k, v));
  const j = await (await fetch(u, { headers: { 'User-Agent': UA } })).json();
  const norm = Object.fromEntries((j.query.normalized ?? []).map((n) => [n.to, n.from]));
  const byTitle = Object.fromEntries(Object.values(j.query.pages).map((p) => [norm[p.title] ?? p.title, p]));
  for (const w of chunk) {
    const p = byTitle['File:' + w.file];
    const ii = p?.imageinfo?.[0];
    if (!ii) { console.log('✗ FALTA', w.id); continue; }
    const m = ii.extmetadata;
    const ok = ii.height >= 3120 && ii.width >= 1440 && /^(Public domain|CC0)/.test(m.LicenseShortName?.value ?? '');
    console.log(`${ok ? '✓' : '✗'} ${w.id} ${ii.width}x${ii.height} [${m.LicenseShortName?.value}] ${strip(m.Artist?.value)} | ${strip(m.DateTimeOriginal?.value)} | ${strip(m.ObjectName?.value)}`);
  }
}
