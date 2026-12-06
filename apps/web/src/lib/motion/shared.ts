/**
 * Elemento compartido tarjeta -> cabecera de arte (FLIP, sin View Transitions).
 * Al tocar una `ArtCard` se guarda el rect y la URL de su imagen (`markShared`). Al montar la `ArtHeader` de destino
 * con la misma imagen (`flyShared`) se crea una capa fija con la imagen en el rect de origen y se anima hasta el rect de
 * destino; luego se retira. Si la imagen no coincide o pasaron más de ~800 ms, no hace nada.
 */
import { dur, EASE_OUT, reducedMotion } from './tokens';

interface Pending { src: string; rect: DOMRect; at: number; focus?: string }
let pending: Pending | null = null;
let flewAt = -1e9;
const MAX_AGE = 800;

export function markShared(el: Element, src: string | undefined, focus?: string) {
  if (!src || reducedMotion()) return;
  pending = { src, rect: el.getBoundingClientRect(), at: performance.now(), focus };
}

/** ¿Hay un elemento compartido reciente? (la transición de ruta usa fundido en vez de deslizar). */
export function hasShared(): boolean {
  return (!!pending && performance.now() - pending.at < MAX_AGE) || performance.now() - flewAt < 400;
}

export function clearShared() { pending = null; }

/**
 * Lanza el vuelo hacia `target` (el contenedor del arte de la cabecera) si `src` coincide con el guardado.
 * Devuelve true si se animó.
 */
export function flyShared(src: string | undefined, target: HTMLElement, content?: HTMLElement | null): boolean {
  const p = pending;
  if (!p || !src || p.src !== src || performance.now() - p.at > MAX_AGE || typeof target.animate !== 'function' || reducedMotion()) return false;
  pending = null;
  flewAt = performance.now();
  // El texto de la cabecera espera a que la imagen aterrice (la capa en vuelo lo taparía); se muestra con un fundido.
  if (content) content.style.opacity = '0';
  const reveal = () => {
    if (!content) return;
    content.style.opacity = '';
    content.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: dur('fast', 180), easing: 'linear' });
  };
  const safety = setTimeout(reveal, 900);
  // Se mide en el siguiente cuadro: Next ya habrá puesto el scroll de la pantalla nueva arriba.
  requestAnimationFrame(() => {
    const d = target.getBoundingClientRect();
    const s = p.rect;
    if (d.width < 8 || d.height < 8 || s.width < 8 || s.height < 8) { clearTimeout(safety); reveal(); return; }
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
    Object.assign(img.style, { width: '100%', height: '100%', objectFit: 'cover', objectPosition: p.focus ?? 'center', display: 'block' });
    layer.appendChild(img);
    document.body.appendChild(layer);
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
        { transform: `translate(${tx}px, ${ty}px) scale(${k})`, clipPath: from },
        { transform: 'translate(0, 0) scale(1)', clipPath: 'inset(0px 0px 0px 0px round 0px)' },
      ],
      { duration: dur('slow', 380), easing: EASE_OUT, fill: 'forwards' },
    );
    grow.onfinish = () => {
      clearTimeout(safety);
      reveal();
      // La cabecera real queda debajo; se funde la capa para no dejar un corte.
      const out = layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur('press', 140), easing: 'linear', fill: 'forwards' });
      out.onfinish = out.oncancel = () => layer.remove();
    };
    grow.oncancel = () => { clearTimeout(safety); reveal(); layer.remove(); };
  });
  return true;
}
