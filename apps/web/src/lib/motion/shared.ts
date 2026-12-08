/**
 * Elemento compartido tarjeta -> cabecera de arte (FLIP, sin View Transitions).
 * Al tocar una `ArtCard` se guarda el rect y la URL de su imagen (`markShared`). Al montar la `ArtHeader` de destino
 * con la misma imagen (`flyShared`) se crea una capa fija con la imagen en el rect de origen y se anima hasta el rect de
 * destino; luego se retira. Si la imagen no coincide o pasaron más de ~800 ms, no hace nada.
 */
import { dur, EASE_OUT, reducedMotion } from './tokens';
import { artFraming, type ArtFraming } from '@/lib/artFocus';

interface Pending { src: string; rect: DOMRect; at: number; frame?: ArtFraming; hold: HTMLElement; timer: ReturnType<typeof setTimeout> }
let pending: Pending | null = null;
let flewAt = -1e9;
const MAX_AGE = 800;
/** Duración total del vuelo (incluye el fundido final de la capa). */
const FLY_MS = 260;

export function markShared(el: Element, src: string | undefined, frame?: ArtFraming) {
  if (!src || reducedMotion()) return;
  dropHold();
  // El rect es el de la imagen de la tarjeta (rellena toda la tarjeta); se mide en el clic.
  const rect = (el.querySelector('img') ?? el).getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return;
  // Capa «en espera»: la imagen se queda en su sitio, encima de la pantalla que se va, hasta que la cabecera de
  // destino monte (entonces vuela). Así no hay hueco mientras carga la ruta. Si tarda, se desvanece.
  const hold = document.createElement('div');
  hold.setAttribute('aria-hidden', 'true');
  Object.assign(hold.style, { position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, zIndex: '35', pointerEvents: 'none', overflow: 'hidden', borderRadius: '14px', transformOrigin: '0 0' });
  const img = document.createElement('img');
  img.src = src;
  img.alt = '';
  frameImg(hold, img, frame);
  hold.appendChild(img);
  document.body.appendChild(hold);
  const timer = setTimeout(() => {
    if (pending?.hold !== hold) return;
    pending = null;
    const out = hold.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur('base', 260), easing: 'linear', fill: 'forwards' });
    out.onfinish = out.oncancel = () => hold.remove();
  }, MAX_AGE);
  pending = { src, rect, at: performance.now(), frame, hold, timer };
}

/** Imagen que cubre su capa con el mismo encuadre que la tarjeta/cabecera (punto de interés o `focus`; lib/artFocus.ts). */
function frameImg(box: HTMLElement, img: HTMLImageElement, frame?: ArtFraming) {
  const { className, style } = artFraming(frame);
  box.classList.add('art-cq');
  if (className) img.className = className;
  Object.assign(img.style, { width: '100%', height: '100%', objectFit: 'cover', display: 'block' });
  for (const [k, v] of Object.entries(style)) {
    if (k.startsWith('--')) img.style.setProperty(k, String(v));
    else img.style.setProperty('object-position', String(v));
  }
}

function dropHold() {
  if (!pending) return;
  clearTimeout(pending.timer);
  pending.hold.remove();
  pending = null;
}

/** ¿Hay un elemento compartido reciente? (la transición de ruta usa fundido en vez de deslizar). */
export function hasShared(): boolean {
  return (!!pending && performance.now() - pending.at < MAX_AGE) || performance.now() - flewAt < 400;
}

export function clearShared() { dropHold(); }

/**
 * Lanza el vuelo hacia `target` (el contenedor del arte de la cabecera) si `src` coincide con el guardado.
 * Devuelve true si se animó.
 */
export function flyShared(src: string | undefined, target: HTMLElement, content?: HTMLElement | null): boolean {
  const p = pending;
  if (!p || !src || p.src !== src || performance.now() - p.at > MAX_AGE || typeof target.animate !== 'function' || reducedMotion()) return false;
  clearTimeout(p.timer);
  pending = null;
  flewAt = performance.now();
  // El texto de la cabecera NO espera a que aterrice la imagen: entra a la vez que vuela (fundido con un pequeño
  // retraso). Se oculta ya, de forma síncrona (estamos en un layout effect, antes de pintar), para que no parpadee.
  if (content) content.style.opacity = '0';
  const reveal = () => {
    if (!content || content.style.opacity === '') return;
    content.style.opacity = '';
    content.animate?.([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: dur('fast', 180), delay: 40, easing: EASE_OUT, fill: 'backwards' });
  };
  const safety = setTimeout(reveal, 600);
  reveal();
  // Se mide en el siguiente cuadro: Next ya habrá puesto el scroll de la pantalla nueva arriba.
  requestAnimationFrame(() => {
    const d = target.getBoundingClientRect();
    const s = p.rect;
    if (d.width < 8 || d.height < 8 || s.width < 8 || s.height < 8) { clearTimeout(safety); p.hold.remove(); return; }
    const layer = document.createElement('div');
    layer.setAttribute('aria-hidden', 'true');
    // Capa del tamaño del destino (la imagen cubre con object-fit); se encoge uniformemente hasta cubrir el origen
    // y un recorte (clip-path) deja a la vista solo el rect de origen, así no se deforma la imagen.
    Object.assign(layer.style, {
      position: 'fixed', left: `${d.left}px`, top: `${d.top}px`, width: `${d.width}px`, height: `${d.height}px`,
      zIndex: '35', pointerEvents: 'none', overflow: 'hidden', transformOrigin: '0 0', willChange: 'transform, opacity',
    });
    const img = document.createElement('img');
    img.src = p.src;
    img.alt = '';
    img.decoding = 'sync';
    frameImg(layer, img, p.frame);
    layer.appendChild(img);
    document.body.appendChild(layer);
    p.hold.remove(); // la capa de vuelo ocupa exactamente su lugar
    const k = Math.max(s.width / d.width, s.height / d.height);
    const tx = s.left + s.width / 2 - (d.left + (d.width * k) / 2);
    const ty = s.top + s.height / 2 - (d.top + (d.height * k) / 2);
    // Recorte (coordenadas locales, antes de escalar) que deja visible justo el rect de origen.
    const cl = (s.left - (d.left + tx)) / k, ct = (s.top - (d.top + ty)) / k;
    const cr = d.width - cl - s.width / k, cb = d.height - ct - s.height / k;
    const from = `inset(${ct}px ${cr}px ${cb}px ${cl}px round ${14 / k}px)`;
    layer.style.clipPath = from;
    const grow = layer.animate(
      [
        { transform: `translate(${tx}px, ${ty}px) scale(${k})`, clipPath: from, opacity: 1, easing: EASE_OUT },
        { transform: 'translate(0, 0) scale(1)', clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1, offset: 0.4 },
        // La cabecera real (misma imagen, nítida) queda debajo: la capa se funde en el último tramo, sin corte ni cambio de aspecto.
        { transform: 'translate(0, 0) scale(1)', clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 0 },
      ],
      { duration: FLY_MS, easing: 'linear', fill: 'forwards' },
    );
    grow.onfinish = () => { clearTimeout(safety); layer.remove(); };
    grow.oncancel = () => { clearTimeout(safety); layer.remove(); };
  });
  return true;
}
