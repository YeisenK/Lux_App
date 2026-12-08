/**
 * Versión para computadora (3840 × 2160, 16:9) de cada fondo, hecha a partir del ORIGINAL (no del recorte vertical):
 *  - obra apaisada (≥ 1,5:1): recorte de cobertura alrededor de `desktopFocus` (o `focus`);
 *  - obra vertical o cuadrada: la obra ENTERA ajustada al alto y centrada, sobre la misma obra ampliada, muy
 *    desenfocada y oscurecida, con un degradado suave hacia los bordes y una sombra difusa bajo el cuadro.
 * La obra principal nunca se amplía más de 1,15×: si el original no llega a 2160 px de alto, se usa la mayor
 * altura posible sin pasar de ese límite.
 */
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readdirSync, existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const sharp = require(path.join(root, 'apps/web/node_modules/sharp'));

export const DW = 3840, DH = 2160, DTW = 640, DTH = 360;
const MAX_UP = 1.15;

/** Original guardado en la caché para `id` (el de más píxeles si hay varios). */
export async function cachedOriginal(cacheDir, id) {
  if (!existsSync(cacheDir)) return null;
  const re = new RegExp(`^${id.replace(/[-]/g, '\\-')}-\\d+\\.jpg$`);
  let best = null;
  for (const f of readdirSync(cacheDir).filter((f) => re.test(f))) {
    const m = await sharp(path.join(cacheDir, f), { limitInputPixels: false }).metadata();
    const px = m.width * m.height;
    if (!best || px > best.px) best = { file: path.join(cacheDir, f), px };
  }
  return best?.file ?? null;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Compone la versión 16:9. Devuelve el JPEG. */
export async function composeDesktop(src, w) {
  // `desktopCrop` [x, y, ancho, alto] en %: recorta el original antes (marcos, retablos o bordes de la fotografía).
  let buf = await sharp(src, { limitInputPixels: false }).rotate().toBuffer({ resolveWithObject: true });
  if (w.desktopCrop) {
    const [cx, cy, cw, ch] = w.desktopCrop;
    const { width: ow, height: oh } = buf.info;
    const region = { left: Math.round((ow * cx) / 100), top: Math.round((oh * cy) / 100), width: Math.round((ow * cw) / 100), height: Math.round((oh * ch) / 100) };
    buf = await sharp(buf.data).extract(region).toBuffer({ resolveWithObject: true });
  }
  const { width: iw, height: ih } = buf.info;
  const img = () => sharp(buf.data, { limitInputPixels: false });
  const A = DW / DH;
  const [fx, fy] = w.desktopFocus ?? w.focus ?? [50, 50];
  const jpeg = (s) => s.jpeg({ quality: 85, mozjpeg: true }).toBuffer();

  if (iw / ih >= 1.5) {
    // Apaisada: recorte de cobertura.
    const cropH = Math.floor(Math.min(ih, iw / A) / (w.desktopZoom ?? 1));
    const cropW = Math.floor(cropH * A);
    if (cropH * MAX_UP < DH) throw new Error(`${w.id}: resolución insuficiente para 16:9 (${iw}×${ih})`);
    const left = clamp(Math.round((iw * fx) / 100 - cropW / 2), 0, iw - cropW);
    const top = clamp(Math.round((ih * fy) / 100 - cropH / 2), 0, ih - cropH);
    return jpeg(img().extract({ left, top, width: cropW, height: cropH }).resize(DW, DH, { fit: 'fill', kernel: 'lanczos3' }));
  }

  // Vertical o cuadrada: la obra entera, sobre su propio fondo desenfocado.
  const mh = Math.min(DH, Math.floor(ih * MAX_UP));
  const mw = Math.round((mh * iw) / ih);
  const main = await img().resize(mw, mh, { kernel: 'lanczos3' }).toBuffer();
  const left = clamp(Math.round((DW - mw) / 2 + ((w.desktopShift ?? 0) * DW) / 100), 0, DW - mw);
  const top = Math.round((DH - mh) / 2);

  // Fondo: la obra en cobertura, reducida, muy desenfocada y oscurecida; luego ampliada y suavizada otra vez.
  const small = await img()
    .resize(256, 144, { fit: 'cover', position: fy < 40 ? 'top' : fy > 60 ? 'bottom' : 'centre' })
    .blur(7)
    .modulate({ brightness: 0.5, saturation: 0.75 })
    .toBuffer();
  const bg = await sharp(small).resize(DW, DH, { kernel: 'cubic' }).blur(16).toBuffer();

  // Degradado hacia los bordes (laterales más oscuros), viñeta vertical suave y sombra difusa bajo el cuadro.
  const pad = 90;
  const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${DW}" height="${DH}">
  <defs>
    <linearGradient id="h" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#000" stop-opacity="0.62"/>
      <stop offset="${((left / DW) * 0.85).toFixed(3)}" stop-color="#000" stop-opacity="0.22"/>
      <stop offset="0.5" stop-color="#000" stop-opacity="0.05"/>
      <stop offset="${(1 - (left / DW) * 0.85).toFixed(3)}" stop-color="#000" stop-opacity="0.22"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.62"/>
    </linearGradient>
    <linearGradient id="v" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0.25"/>
      <stop offset="0.3" stop-color="#000" stop-opacity="0"/>
      <stop offset="0.7" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.3"/>
    </linearGradient>
    <filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="48"/></filter>
  </defs>
  <rect width="${DW}" height="${DH}" fill="url(#h)"/>
  <rect width="${DW}" height="${DH}" fill="url(#v)"/>
  <rect x="${left - pad / 3}" y="${top - pad / 3}" width="${mw + (pad * 2) / 3}" height="${mh + (pad * 2) / 3}" fill="#000" fill-opacity="0.55" filter="url(#s)"/>
</svg>`);
  return jpeg(sharp(bg).composite([{ input: overlay }, { input: main, left, top }]));
}

/** Genera `desktop/<id>.jpg` y su miniatura; devuelve el objeto `desktop` del catálogo. */
export async function makeDesktop(src, w, outDir) {
  await mkdir(path.join(outDir, 'desktop', 'thumbs'), { recursive: true });
  const out = await composeDesktop(src, w);
  const file = `desktop/${w.id}.jpg`;
  const thumb = `desktop/thumbs/${w.id}.webp`;
  await writeFile(path.join(outDir, file), out);
  await sharp(out).resize(DTW, DTH).webp({ quality: 74 }).toFile(path.join(outDir, thumb));
  return { file, thumb, width: DW, height: DH, bytes: out.length, sha256: createHash('sha256').update(out).digest('hex') };
}
