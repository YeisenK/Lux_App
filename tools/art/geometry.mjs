// Geometría común de fetch-art.mjs y fetch-art-hd.mjs: recorte entre 4:5 (retrato) y 4:3 (apaisado) y punto de interés.
//
// `focus` (catálogo) = centro del recorte y object-position heredado.
// `face`  (catálogo, opcional) = punto de interés (cara principal o grupo de caras) en % del archivo ORIGINAL de Commons.
//   Si el recorte alrededor de `focus` dejaría la cara demasiado arriba/abajo (o fuera), se desplaza para incluirla.
//   La app recibe ese punto ya traducido al recorte (`poi`) y coloca la imagen para que la cara quede visible en cualquier
//   proporción (ver apps/web/src/lib/artFocus.ts).

/** `cut` ("x y ancho alto", % del original) → rectángulo en px para sharp.extract. */
export function cutBox(cut, width, height) {
  const [x, y, w, h] = cut.split(/\s+/).map((v) => parseFloat(v) / 100);
  return { left: Math.round(x * width), top: Math.round(y * height), width: Math.round(w * width), height: Math.round(h * height) };
}

export const pct = (s) => s.split(/\s+/).map((v) => parseFloat(v) / 100);

/**
 * Recorte sobre una imagen ya redimensionada a `width`×`height` (px). Devuelve
 * `{ mode: 'none' | 'v' | 'h', top, left, width, height, scaledWidth? }`:
 * - 'v': extraer `height` px desde `top` (imagen alta).
 * - 'h': la imagen se escala a alto `height` (ancho `scaledWidth`) y se extraen `width` px desde `left` (imagen apaisada).
 */
export function cropBox(width, height, focus, face, portrait = false) {
  const [fx, fy] = pct(focus);
  const poi = face ? pct(face) : null;
  const MAX_HEIGHT = Math.round(width * 1.25);
  const MIN_HEIGHT = Math.round((width * 3) / 4);
  if (height > MAX_HEIGHT) {
    const clampTop = (v) => Math.round(Math.min(Math.max(v, 0), height - MAX_HEIGHT));
    let top = clampTop(fy * height - MAX_HEIGHT / 2);
    if (poi) {
      const rel = (poi[1] * height - top) / MAX_HEIGHT;
      if (rel < 0.15 || rel > 0.6) top = clampTop(poi[1] * height - 0.38 * MAX_HEIGHT);
    }
    return { mode: 'v', top, left: 0, width, height: MAX_HEIGHT };
  }
  if (!portrait && height < MIN_HEIGHT) {
    const w = Math.round((width * MIN_HEIGHT) / height);
    const clampLeft = (v) => Math.round(Math.min(Math.max(v, 0), w - width));
    let left = clampLeft(fx * w - width / 2);
    if (poi) {
      const rel = (poi[0] * w - left) / width;
      if (rel < 0.2 || rel > 0.8) left = clampLeft(poi[0] * w - width / 2);
    }
    return { mode: 'h', top: 0, left, width, height: MIN_HEIGHT, scaledWidth: w };
  }
  return { mode: 'none', top: 0, left: 0, width, height };
}

/** Punto de interés traducido al recorte (fracciones 0..1, 3 decimales), o `undefined` sin `face`. */
export function poiInCrop(box, srcWidth, srcHeight, face) {
  if (!face) return undefined;
  const [px, py] = pct(face);
  const sw = box.mode === 'h' ? box.scaledWidth : srcWidth;
  const sh = box.mode === 'h' ? box.height : srcHeight;
  const r = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
  return [r((px * sw - box.left) / box.width), r((py * sh - box.top) / box.height)];
}
