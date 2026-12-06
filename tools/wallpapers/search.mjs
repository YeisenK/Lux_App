#!/usr/bin/env node
/** Busca candidatas en Commons: node tools/wallpapers/search.mjs "consulta" ["consulta 2" …]. Lista archivos con licencia y tamaño. */
import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
const UA = 'LuxApp-wallpapers/1.0 (https://github.com/YeisenK/Lux_App)';
for (const q of process.argv.slice(2)) {
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({ action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', gsrsearch: q, gsrlimit: '15', prop: 'imageinfo', iiprop: 'size|extmetadata', iiextmetadatafilter: 'LicenseShortName' }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u, { headers: { 'User-Agent': UA } });
  const j = await r.json();
  console.log(`\n## ${q}`);
  const pages = Object.values(j.query?.pages ?? {}).sort((a, b) => a.index - b.index);
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    const lic = ii.extmetadata?.LicenseShortName?.value ?? '?';
    const ok = ii.height >= 3120 && ii.width >= 1440 ? '✓' : ' ';
    if (ok === '✓' && /^(Public domain|CC0)/.test(lic)) console.log(`${ii.width}x${ii.height} [${lic}] ${p.title}`);
  }
  await new Promise((r) => setTimeout(r, 400));
}
