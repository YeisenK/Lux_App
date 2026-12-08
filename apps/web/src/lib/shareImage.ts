import type { Art } from './art';
import { coverRect, creditLine, firstVerseNumber, layoutMetrics, liturgicalRuleColor, parseFocus, stripQuotes, type ImageFormat, type ImageStyle } from './shareStyles';
import { superscript } from './shareQuote';
import { artObjectPosition, type ArtFraming } from './artFocus';
import type { LiturgicalColor } from '@bc/shared';

export type { ImageFormat, ImageStyle } from './shareStyles';

/** Cuadro de la app o foto propia (solo local; sin crédito). */
export type ArtInput = { kind: 'work'; work: Art; /** Versión en alta calidad (solo en memoria) */ hd?: (CanvasImageSource & { width: number; height: number }) | null } | { kind: 'photo'; bitmap: CanvasImageSource & { width: number; height: number }; focusY: number };

export const FORMATS: Record<ImageFormat, { w: number; h: number; label: string }> = {
  square: { w: 1080, h: 1080, label: 'Cuadrado 1:1' },
  portrait: { w: 1080, h: 1350, label: 'Vertical 4:5' },
  story: { w: 1080, h: 1920, label: 'Historia 9:16' },
};

export interface ShareImageInput {
  /** Texto ya entrecomillado */
  body: string;
  /** «Jn 3,16-18 (BLL)» */
  referenceLine: string;
  /** Avisos y atribución exigidos por la versión */
  notices: string[];
  format: ImageFormat;
  style: ImageStyle;
  /** Variante negra de «Monástico» */
  dark?: boolean;
  /** Cuadro (obligatorio en Estampa, Retablo y Velado; opcional en los demás) */
  art?: ArtInput | null;
  /** Nombre del libro (cabecera de «Misal») */
  bookName?: string;
  /** Sigla de la versión («BLL»); en la imagen es lo único que se indica de ella */
  versionLabel?: string;
  /** Número de versículo si es uno solo (superíndice de «Nocturno») */
  verseNumber?: number | null;
  liturgicalColor?: LiturgicalColor | null;
  /** Escala del lienzo respecto del formato (1 = tamaño completo; la vista previa usa menos). */
  scale?: number;
}

/** Divide el texto en líneas que caben en `maxWidth` según `measure`. */
export function wrapLines(text: string, maxWidth: number | ((lineIndex: number) => number), measure: (s: string) => number): string[] {
  const lines: string[] = [];
  const widthOf = typeof maxWidth === 'number' ? () => maxWidth : maxWidth;
  let cur = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const test = cur ? `${cur} ${word}` : word;
    if (cur && measure(test) > widthOf(lines.length)) {
      lines.push(cur);
      cur = word;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Avisos que sí van en la imagen: solo atribuciones de licencia (nunca «borrador» ni «sin aprobación»). */
export const imageAttributions = (notices: string[]) => notices.filter((n) => !/borrador|aprobaci/i.test(n));

/** Pie de la imagen: «[Fondo: ]cuadro · BLL · atribución». Sin cuadro (o con foto propia) queda «BLL». */
export function imageFooterText(o: { credit?: string; versionLabel?: string; notices: string[]; prefix?: string }): string {
  return [o.credit ? `${o.prefix ?? ''}${o.credit}` : '', o.versionLabel ?? '', ...imageAttributions(o.notices)].filter(Boolean).join(' · ');
}

export interface FitResult {
  size: number;
  lineHeight: number;
  lines: string[];
  /** El texto no cabe ni con el tamaño mínimo: `lines` está recortado con «…» */
  overflow: boolean;
}

/** Mayor tamaño de letra (de `max` a `min`) con el que el texto cabe en la caja; si no cabe, recorta y avisa. */
export function fitText(
  text: string,
  box: { w: number; h: number },
  measureAt: (size: number) => (s: string) => number,
  opts: { max: number; min: number; step?: number; lineHeight?: number; indent?: { lines: number; width: (size: number) => number } },
): FitResult {
  const step = opts.step ?? 2;
  const lh = opts.lineHeight ?? 1.4;
  let size = opts.max;
  const widthFn = (sz: number) => (i: number) => (opts.indent && i < opts.indent.lines ? box.w - opts.indent.width(sz) : box.w);
  for (; size >= opts.min; size -= step) {
    const lines = wrapLines(text, widthFn(size), measureAt(size));
    if (lines.length * size * lh <= box.h) return { size, lineHeight: size * lh, lines, overflow: false };
  }
  size = opts.min;
  const measure = measureAt(size);
  const all = wrapLines(text, widthFn(size), measure);
  const maxLines = Math.max(1, Math.floor(box.h / (size * lh)));
  const lines = all.slice(0, maxLines);
  let last = `${lines[lines.length - 1] ?? ''}…`;
  const lastW = widthFn(size)(lines.length - 1);
  while (last.length > 2 && measure(last) > lastW) last = `${last.slice(0, -2).trimEnd()}…`;
  lines[lines.length - 1] = last;
  return { size, lineHeight: size * lh, lines, overflow: true };
}

/** Familia de una variable CSS de next/font con respaldo. */
function cssFamily(variable: string, fallback: string): string {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
    if (v) return `${v}, ${fallback}`;
  } catch {
    /* sin DOM */
  }
  return fallback;
}
const serifFamily = () => cssFamily('--font-serif', 'Georgia, "Times New Roman", serif');
const sansFamily = () => cssFamily('--font-sans', 'system-ui, "Helvetica Neue", Arial, sans-serif');

async function ensureFonts(serif: string, sans: string) {
  try {
    await Promise.all([...[300, 400, 600].map((w) => document.fonts.load(`${w} 40px ${serif}`)), document.fonts.load(`italic 400 40px ${serif}`), ...[400, 500].map((w) => document.fonts.load(`${w} 30px ${sans}`))]);
    await document.fonts.ready;
  } catch {
    /* se usa el respaldo */
  }
}

// Cuadros locales ya decodificados: cambiar de estilo o formato no vuelve a leer ni decodificar el .webp.
const IMG_CACHE = new Map<string, Promise<HTMLImageElement>>();
const IMG_CACHE_MAX = 8;

function loadImage(src: string): Promise<HTMLImageElement> {
  const hit = IMG_CACHE.get(src);
  if (hit) return hit;
  const p = new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    img.onload = () => void img.decode().catch(() => undefined).then(() => res(img));
    img.onerror = () => rej(new Error('No se pudo cargar el cuadro'));
    img.src = src;
  });
  p.catch(() => IMG_CACHE.delete(src));
  IMG_CACHE.set(src, p);
  if (IMG_CACHE.size > IMG_CACHE_MAX) IMG_CACHE.delete(IMG_CACHE.keys().next().value!);
  return p;
}

interface Pic {
  img: CanvasImageSource & { width: number; height: number };
  /** Encuadre por punto de interés del cuadro (si lo tiene). */
  frame?: ArtFraming;
  focus: { x: number; y: number };
  credit: string;
}

type Ctx = CanvasRenderingContext2D;
interface R {
  c: Ctx;
  W: number;
  H: number;
  v: number;
  serif: string;
  sans: string;
  input: ShareImageInput;
  pic: Pic | null;
}

const ASC = 0.92, CONTENT = 1.25;
/** Línea base de una línea de altura `lh` que empieza en `top` (como el reparto de interlineado de CSS). */
const base = (top: number, lh: number, size: number) => top + (lh - CONTENT * size) / 2 + ASC * size;

const setSpacing = (c: Ctx, px: number) => {
  if ('letterSpacing' in c) (c as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
};
const font = (r: R, px: number, o: { w?: number; italic?: boolean; sans?: boolean } = {}) => `${o.italic ? 'italic ' : ''}${o.w ?? 400} ${px}px ${o.sans ? r.sans : r.serif}`;
const measurer = (r: R, f: string) => (s: string) => {
  r.c.font = f;
  return r.c.measureText(s).width;
};

const SUPS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const supDigits = (s: string) => [...s].map((ch) => SUPS.indexOf(ch)).join('');

/** Dibuja una línea; las cifras de versículo (superíndices Unicode) se pintan como cifras pequeñas y elevadas en un tono apagado. */
function drawRuns(r: R, line: string, x: number, y: number, align: 'left' | 'center', color: string, supColor: string, size: number) {
  const { c } = r;
  const main = c.font;
  const parts = line.split(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/).filter(Boolean).map((p) => {
    const sup = /^[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(p);
    const f = sup ? font(r, size * 0.5, { sans: true }) : main;
    c.font = f;
    const text = sup ? supDigits(p) : p;
    return { text, sup, f, w: c.measureText(text).width };
  });
  let cx = align === 'center' ? x - parts.reduce((a, p) => a + p.w, 0) / 2 : x;
  c.textAlign = 'left';
  for (const p of parts) {
    c.font = p.f;
    c.fillStyle = p.sup ? supColor : color;
    c.fillText(p.text, cx, p.sup ? y - size * 0.34 : y);
    cx += p.w;
  }
  c.font = main;
}

function drawLines(r: R, lines: string[], x: number, top: number, lh: number, size: number, align: 'left' | 'center', color: string, supColor = '#8a8a90') {
  r.c.textBaseline = 'alphabetic';
  lines.forEach((l, i) => drawRuns(r, l, x, base(top + i * lh, lh, size), align, color, supColor, size));
}

/** Texto suelto con espaciado de letras (versalitas, «LUX»). */
function drawSpaced(r: R, text: string, x: number, y: number, o: { px: number; w?: number; sans?: boolean; spacing: number; color: string; align: 'left' | 'center' | 'right'; alpha?: number }) {
  const { c } = r;
  c.save();
  c.font = font(r, o.px, o);
  setSpacing(c, o.spacing);
  c.fillStyle = o.color;
  c.globalAlpha = o.alpha ?? 1;
  c.textBaseline = 'alphabetic';
  // El espaciado añade un hueco tras la última letra: se compensa para centrar/alinear.
  const w = c.measureText(text).width - ('letterSpacing' in c ? o.spacing : 0);
  c.textAlign = 'left';
  c.fillText(text, o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x, y);
  c.restore();
  return w;
}

function drawPic(r: R, x: number, y: number, w: number, h: number, focus?: { x: number; y: number }) {
  const p = r.pic!;
  // Con punto de interés (cara), el encuadre se calcula para esta caja, como en la app (lib/artFocus.ts).
  focus ??= p.frame?.poi ? artObjectPosition(p.frame, p.img.width, p.img.height, w, h) : p.focus;
  const s = coverRect(p.img.width, p.img.height, w, h, focus);
  r.c.imageSmoothingQuality = 'high';
  r.c.drawImage(p.img, s.sx, s.sy, s.sw, s.sh, x, y, w, h);
}

function roundRectPath(c: Ctx, x: number, y: number, w: number, h: number, rad: number) {
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

/** Cuadro a pantalla completa, difuminado (reducción y ampliación) y oscurecido (~brillo .45). */
function drawVeiled(r: R) {
  const { c, W, H } = r;
  const small = document.createElement('canvas');
  small.width = Math.max(8, Math.round(W / 10));
  small.height = Math.max(8, Math.round(H / 10));
  const sctx = small.getContext('2d')!;
  const s = coverRect(r.pic!.img.width, r.pic!.img.height, small.width, small.height, r.pic!.focus);
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(r.pic!.img, s.sx, s.sy, s.sw, s.sh, 0, 0, small.width, small.height);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(small, 0, 0, W, H);
  c.fillStyle = 'rgba(0,0,0,0.55)';
  c.fillRect(0, 0, W, H);
}


/** Pie común: avisos (y crédito) en letra mínima + «LUX». Devuelve la altura que ocupa. */
function footerMetrics(r: R, notes: string, width: number, px: number, lhK = 1.4) {
  const lines = notes ? wrapLines(notes, width, measurer(r, font(r, px, { sans: true }))) : [];
  return { lines, lh: px * lhK, h: lines.length * px * lhK };
}

const finish = (fit: FitResult) => fit.overflow;

// ───────────────────────── Estilos ─────────────────────────

function drawMisal(r: R): boolean {
  const { c, W, H, v, input } = r;
  const rubric = '#9e2a22', ink = '#2b2218', muted = '#7a6a52', rule = '#d2c3a3';
  const m = layoutMetrics(input.format);
  const padX = 102, padTop = 168 * v, padBottom = 120 * Math.max(v, 0.6);
  const innerW = W - padX * 2;
  c.fillStyle = '#f6f0e4';
  c.fillRect(0, 0, W, H);

  let top = padTop;
  if (r.pic) {
    c.save();
    roundRectPath(c, padX, top, innerW, m.thumb, 9);
    c.clip();
    drawPic(r, padX, top, innerW, m.thumb);
    c.restore();
    top += m.thumb + 54;
  }
  const title = (input.bookName ?? '').toUpperCase();
  const titleH = title ? 30 * 1.4 : 0;
  if (title) drawSpaced(r, title, W / 2, base(top, titleH, 30), { px: 30, sans: true, spacing: 6, color: rubric, align: 'center' });

  const notes = imageFooterText({ credit: r.pic?.credit, versionLabel: input.versionLabel, notices: input.notices });
  const f = footerMetrics(r, notes, innerW, 24);
  const luxH = 27 * 1.4;
  const footerH = f.h + (f.lines.length ? 12 : 0) + luxH;
  const footerTop = H - padBottom - footerH;

  const refSize = 45, refH = refSize * 1.5, gap = 54;
  const body = stripQuotes(input.body);
  const cap = body.charAt(0);
  const rest = body.slice(1);
  const avail = footerTop - (top + titleH) - 60 * Math.max(v, 0.5) - refH - gap;
  const measureAt = (px: number) => measurer(r, font(r, px));
  const fit = fitText(rest, { w: innerW, h: avail }, measureAt, {
    max: 66, min: 30, lineHeight: 1.5,
    indent: { lines: 2, width: (sz) => measurer(r, font(r, sz * (58 / 22)))(cap) + 24 },
  });
  const blockH = fit.lines.length * fit.lineHeight + gap + refH;
  const y0 = top + titleH + (footerTop - (top + titleH) - blockH) / 2;

  // Capitular en rojo rúbrica; las dos primeras líneas se sangran a su lado.
  const capSize = fit.size * (58 / 22);
  c.font = font(r, capSize);
  const capW = c.measureText(cap).width + 24;
  c.fillStyle = rubric;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillText(cap, padX, y0 + 15 + capSize * 0.72);
  c.font = font(r, fit.size);
  fit.lines.forEach((l, i) => {
    const x = padX + (i < 2 ? capW : 0);
    drawRuns(r, l, x, base(y0 + i * fit.lineHeight, fit.lineHeight, fit.size), 'left', ink, muted, fit.size);
  });

  // Referencia entre filetes.
  const ry = y0 + fit.lines.length * fit.lineHeight + gap;
  c.font = font(r, refSize, { w: 600 });
  const rw = c.measureText(input.referenceLine).width;
  c.fillStyle = rubric;
  c.textAlign = 'center';
  c.fillText(input.referenceLine, W / 2, base(ry, refH, refSize));
  c.fillStyle = rule;
  const lineW = (innerW - rw) / 2 - 30;
  c.fillRect(padX, ry + refH / 2 - 1.5, lineW, 3);
  c.fillRect(W - padX - lineW, ry + refH / 2 - 1.5, lineW, 3);

  // Pie.
  let y = footerTop;
  c.textAlign = 'center';
  c.fillStyle = muted;
  c.font = font(r, 24, { sans: true });
  for (const l of f.lines) {
    c.fillText(l, W / 2, base(y, f.lh, 24));
    y += f.lh;
  }
  drawSpaced(r, 'LUX', W / 2, base(y + (f.lines.length ? 12 : 0), luxH, 27), { px: 27, sans: true, spacing: 10.8, color: muted, align: 'center' });
  return finish(fit);
}

function drawEstampa(r: R): boolean {
  const { c, W, H, input } = r;
  const gold = '#b08a3e', goldText = '#7a5a24', ink = '#2b2218', muted = '#7a6a52';
  const m = layoutMetrics(input.format);
  const pv = Math.max(r.v, 0.6);
  c.fillStyle = '#efe6d2';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = gold;
  c.lineWidth = 3;
  c.strokeRect(66 + 1.5, 66 + 1.5, W - 132 - 3, H - 132 - 3);
  const ix = 84, iy = 84, iw = W - 168, ih = H - 168;
  c.fillStyle = '#faf5ea';
  c.fillRect(ix, iy, iw, ih);
  c.lineWidth = 6;
  c.strokeRect(ix + 3, iy + 3, iw - 6, ih - 6);

  const padX = ix + 6 + 72, cw = iw - 12 - 144;
  let y = iy + 6 + 90 * pv;
  if (r.pic) {
    const { w, h } = m.medallion;
    const cx = W / 2;
    c.save();
    c.beginPath();
    c.ellipse(cx, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    c.clip();
    drawPic(r, cx - w / 2, y, w, h);
    c.restore();
    c.lineWidth = 6;
    c.beginPath();
    c.ellipse(cx, y + h / 2, w / 2 - 3, h / 2 - 3, 0, 0, Math.PI * 2);
    c.stroke();
    y += h + 60 * pv;
  }

  const notes = imageFooterText({ credit: r.pic?.credit, versionLabel: input.versionLabel, notices: input.notices });
  const f = footerMetrics(r, notes, cw, 21);
  const luxH = 24 * 1.4;
  const footerH = f.h + 9 + luxH;
  const footerTop = iy + ih - 6 - 66 * pv - footerH;
  const refSize = 42, refH = refSize * 1.5;
  const body = input.body;
  const avail = footerTop - 48 - y - 54 - refH;
  const fit = fitText(body, { w: cw, h: avail }, (px) => measurer(r, font(r, px, { italic: true })), { max: 57, min: 28, lineHeight: 1.5 });
  r.c.font = font(r, fit.size, { italic: true });
  drawLines(r, fit.lines, W / 2, y, fit.lineHeight, fit.size, 'center', ink, muted);
  const ry = y + fit.lines.length * fit.lineHeight + 54;
  drawSpaced(r, input.referenceLine.toUpperCase(), W / 2, base(ry, refH, refSize), { px: refSize, w: 600, spacing: 3.4, color: goldText, align: 'center' });

  let fy = footerTop;
  c.textAlign = 'center';
  c.fillStyle = muted;
  c.font = font(r, 21, { sans: true });
  for (const l of f.lines) {
    c.fillText(l, W / 2, base(fy, f.lh, 21));
    fy += f.lh;
  }
  drawSpaced(r, 'LUX', W / 2, base(fy + 9, luxH, 24), { px: 24, sans: true, spacing: 9.6, color: goldText, align: 'center' });
  return finish(fit);
}

function drawMonastico(r: R): boolean {
  const { c, W, H, v, input } = r;
  const dark = !!input.dark;
  const bg = dark ? '#0a0a0a' : '#ffffff', fg = dark ? '#f2f2f2' : '#111111';
  const m = layoutMetrics(input.format);
  const padX = 96, padTop = 192 * v, padBottom = 120 * Math.max(v, 0.6);
  const innerW = W - padX * 2;
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  let top = padTop;
  if (r.pic) {
    c.save();
    roundRectPath(c, padX, top, innerW, m.thumb, 6);
    c.clip();
    drawPic(r, padX, top, innerW, m.thumb);
    c.restore();
    top += m.thumb + 54;
  }
  const refH = 33 * 1.4;
  c.save();
  c.globalAlpha = 0.55;
  c.fillStyle = fg;
  c.font = font(r, 33, { sans: true });
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillText(input.referenceLine, padX, base(top, refH, 33));
  c.restore();

  const notes = imageFooterText({ credit: r.pic?.credit, versionLabel: input.versionLabel, notices: input.notices });
  const f = footerMetrics(r, notes, Math.min(600, innerW - 200), 24);
  const footerH = Math.max(f.h, 30 * 1.4);
  const footerTop = H - padBottom - footerH;
  const avail = footerTop - (top + refH) - 90 * Math.max(v, 0.5);
  const fit = fitText(stripQuotes(input.body), { w: innerW, h: avail }, (px) => measurer(r, font(r, px, { w: 300 })), { max: 90, min: 36, lineHeight: 1.28 });
  c.font = font(r, fit.size, { w: 300 });
  const y0 = top + refH + (footerTop - (top + refH) - fit.lines.length * fit.lineHeight) / 2;
  drawLines(r, fit.lines, padX, y0, fit.lineHeight, fit.size, 'left', fg, dark ? '#8a8a8a' : '#8a8a8a');

  c.save();
  c.globalAlpha = 0.55;
  c.fillStyle = fg;
  c.font = font(r, 24, { sans: true });
  c.textAlign = 'left';
  f.lines.forEach((l, i) => c.fillText(l, padX, base(footerTop + footerH - f.h + i * f.lh, f.lh, 24)));
  c.restore();
  drawSpaced(r, 'LUX', W - padX, base(footerTop + footerH - 30 * 1.4, 30 * 1.4, 30), { px: 30, w: 500, sans: true, spacing: 9, color: fg, align: 'right' });
  return finish(fit);
}

function drawRetablo(r: R): boolean {
  const { c, W, H, input } = r;
  const gold = '#c9a35c', ink = '#eee6d8', muted = '#9a8f7c', bg = '#17130f';
  const m = layoutMetrics(input.format);
  const pv = Math.max(r.v, 0.6);
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  const artH = m.retabloArt;
  if (r.pic) {
    drawPic(r, 0, 0, W, artH);
    const fh = Math.round(artH * 0.4);
    const g = c.createLinearGradient(0, artH - fh, 0, artH);
    g.addColorStop(0, 'rgba(23,19,15,0)');
    g.addColorStop(1, bg);
    c.fillStyle = g;
    c.fillRect(0, artH - fh, W, fh + 1);
  }
  const padX = 90, innerW = W - padX * 2;
  const padBottom = 102 * pv;
  let y = (r.pic ? artH : 0) + 18 + (r.pic ? 0 : 140 * pv);
  c.fillStyle = gold;
  c.fillRect(padX, y, 84, 6);
  y += 6 + 48;

  const f = footerMetrics(r, imageFooterText({ credit: r.pic?.credit, versionLabel: input.versionLabel, notices: input.notices }), innerW - 330, 21);
  const footerH = Math.max(f.h, 27 * 1.4);
  const footerTop = H - padBottom - footerH;
  const refSize = 45, refH = refSize * 1.4;
  const avail = footerTop - 36 - y - 48 - refH;
  const fit = fitText(input.body, { w: innerW, h: avail }, (px) => measurer(r, font(r, px)), { max: 60, min: 28, lineHeight: 1.45 });
  c.font = font(r, fit.size);
  drawLines(r, fit.lines, padX, y, fit.lineHeight, fit.size, 'left', ink, muted);
  const ry = y + fit.lines.length * fit.lineHeight + 48;
  c.font = font(r, refSize, { w: 600 });
  c.fillStyle = gold;
  c.textAlign = 'left';
  c.fillText(input.referenceLine, padX, base(ry, refH, refSize));

  c.fillStyle = muted;
  c.font = font(r, 21, { sans: true });
  c.textAlign = 'left';
  f.lines.forEach((l, i) => c.fillText(l, padX, base(footerTop + footerH - f.h + i * f.lh, f.lh, 21)));
  drawSpaced(r, 'LUX', W - padX, base(footerTop + footerH - 27 * 1.4, 27 * 1.4, 27), { px: 27, sans: true, spacing: 9.45, color: gold, align: 'right' });
  return finish(fit);
}

function drawVelado(r: R): boolean {
  const { c, W, H, v, input } = r;
  c.fillStyle = '#111111';
  c.fillRect(0, 0, W, H);
  if (r.pic) drawVeiled(r);
  const padX = 102, innerW = W - padX * 2;
  const pv = Math.max(v, 0.55);
  const muted = 'rgba(255,255,255,0.7)';
  const notes = imageFooterText({ credit: r.pic?.credit, versionLabel: input.versionLabel, notices: input.notices, prefix: 'Fondo: ' });
  const f = footerMetrics(r, notes, innerW, 21, 1.4);
  const luxH = 27 * 1.4;
  const footerH = f.h + 9 + luxH;
  const footerTop = H - 102 * pv - footerH;
  const top = 330 * v, refSize = 39, refH = refSize * 1.4, gap = 66;
  const avail = footerTop - 30 - top - gap - refH;
  const fit = fitText(input.body, { w: innerW, h: avail }, (px) => measurer(r, font(r, px)), { max: 72, min: 30, lineHeight: 1.45 });
  const blockH = fit.lines.length * fit.lineHeight + gap + refH;
  const y0 = top + (footerTop - 30 - top - blockH) / 2;
  c.font = font(r, fit.size);
  drawLines(r, fit.lines, W / 2, y0, fit.lineHeight, fit.size, 'center', '#ffffff', 'rgba(255,255,255,0.6)');
  drawSpaced(r, input.referenceLine.toUpperCase(), W / 2, base(y0 + fit.lines.length * fit.lineHeight + gap, refH, refSize), { px: refSize, w: 500, sans: true, spacing: 4.7, color: '#ffffff', align: 'center' });

  c.fillStyle = muted;
  c.textAlign = 'center';
  c.font = font(r, 21, { sans: true });
  f.lines.forEach((l, i) => c.fillText(l, W / 2, base(footerTop + i * f.lh, f.lh, 21)));
  drawSpaced(r, 'LUX', W / 2, base(footerTop + f.h + 9, luxH, 27), { px: 27, sans: true, spacing: 10.8, color: muted, align: 'center' });
  return finish(fit);
}

function drawNocturno(r: R): boolean {
  const { c, W, H, v, input } = r;
  const m = layoutMetrics(input.format);
  const padX = 96, padTop = 288 * v, padBottom = 120 * Math.max(v, 0.6);
  const innerW = W - padX * 2;
  const rule = liturgicalRuleColor(input.liturgicalColor);
  c.fillStyle = '#000000';
  c.fillRect(0, 0, W, H);
  let top = padTop;
  if (r.pic) {
    c.save();
    roundRectPath(c, padX, top, innerW, m.thumb, 6);
    c.clip();
    drawPic(r, padX, top, innerW, m.thumb);
    c.restore();
    top += m.thumb + 60;
  }
  let body = stripQuotes(input.body);
  if (input.verseNumber && !firstVerseNumber(body)) body = `${superscript(input.verseNumber)} ${body}`;

  const gutter = 6 + 48, textX = padX + gutter, textW = innerW - gutter;
  const notes = imageFooterText({ credit: r.pic?.credit, versionLabel: input.versionLabel, notices: input.notices });
  const f = footerMetrics(r, notes, Math.min(570, innerW - 200), 21);
  const footerH = Math.max(f.h, 27 * 1.4);
  const footerTop = H - padBottom - footerH;
  const refSize = 39, refH = refSize * 1.4, gap = 60;
  const avail = footerTop - 48 - top - gap - refH;
  const fit = fitText(body, { w: textW, h: avail }, (px) => measurer(r, font(r, px)), { max: 69, min: 30, lineHeight: 1.5 });
  const blockH = fit.lines.length * fit.lineHeight + gap + refH;
  c.fillStyle = rule;
  c.fillRect(padX, top, 6, blockH);
  c.font = font(r, fit.size);
  drawLines(r, fit.lines, textX, top, fit.lineHeight, fit.size, 'left', '#ececee', '#8a8a90');
  c.save();
  setSpacing(c, 2.3);
  c.font = font(r, refSize, { sans: true });
  c.fillStyle = '#bdbdc2';
  c.textAlign = 'left';
  c.fillText(input.referenceLine, textX, base(top + fit.lines.length * fit.lineHeight + gap, refH, refSize));
  c.restore();

  c.fillStyle = '#77777d';
  c.font = font(r, 21, { sans: true });
  c.textAlign = 'left';
  f.lines.forEach((l, i) => c.fillText(l, padX, base(footerTop + footerH - f.h + i * f.lh, f.lh, 21)));
  drawSpaced(r, 'LUX', W - padX, base(footerTop + footerH - 27 * 1.4, 27 * 1.4, 27), { px: 27, sans: true, spacing: 10.8, color: '#77777d', align: 'right' });
  return finish(fit);
}

const DRAW: Record<ImageStyle, (r: R) => boolean> = {
  misal: drawMisal,
  estampa: drawEstampa,
  monastico: drawMonastico,
  retablo: drawRetablo,
  velado: drawVelado,
  nocturno: drawNocturno,
};

async function resolvePic(art?: ArtInput | null): Promise<Pic | null> {
  if (!art) return null;
  if (art.kind === 'photo') return { img: art.bitmap, focus: { x: 0.5, y: Math.min(1, Math.max(0, art.focusY)) }, credit: '' };
  try {
    const img = art.hd ?? (await loadImage(art.work.src));
    return { img, focus: parseFocus(art.work.focus), frame: art.work, credit: creditLine(art.work) };
  } catch {
    return null; // sin cuadro: se dibuja el estilo sin él
  }
}

export async function renderQuoteImage(input: ShareImageInput): Promise<{ blob: Blob; overflow: boolean }> {
  const { w: W, h: H } = FORMATS[input.format];
  const serif = serifFamily(), sans = sansFamily();
  await ensureFonts(serif, sans);
  const canvas = document.createElement('canvas');
  const scale = input.scale && input.scale > 0 && input.scale < 1 ? input.scale : 1;
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const c = canvas.getContext('2d')!;
  if (scale !== 1) c.scale(canvas.width / W, canvas.height / H);
  const pic = await resolvePic(input.art);
  const r: R = { c, W, H, v: layoutMetrics(input.format).v, serif, sans, input, pic };
  const overflow = DRAW[input.style](r);
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo generar la imagen'))), 'image/jpeg', scale === 1 ? 0.95 : 0.85));
  return { blob, overflow };
}
