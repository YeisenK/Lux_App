/**
 * CSP propia para cada capítulo de un EPUB importado.
 *
 * epub.js ya pinta los capítulos en un iframe sin `allow-scripts`, pero un libro puede traer imágenes, hojas de
 * estilo, fuentes o `url()` en el CSS que apunten a un servidor ajeno (un píxel de rastreo, por ejemplo). En la web
 * los frena la CSP del servidor; en el APK no hay cabecera CSP. Con esta `<meta http-equiv>` al principio del
 * documento del capítulo, el propio capítulo solo puede cargar recursos del libro (blob:/data:, que es como epub.js
 * sirve las imágenes, el CSS y las fuentes del archivo) y de la app; nada de fuera, ni formularios, ni marcos.
 */
export const EPUB_SECTION_CSP = [
  "default-src 'none'",
  "img-src 'self' blob: data:",
  "style-src 'self' blob: data: 'unsafe-inline'",
  "font-src 'self' blob: data:",
  "media-src 'self' blob: data:",
  "form-action 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
].join('; ');

/** Inserta la CSP como primer hijo de <head> (crea el <head> si falta). Idempotente. */
export function addSectionCsp(doc: Document): void {
  const root = doc.documentElement;
  if (!root) return;
  const ns = root.namespaceURI || 'http://www.w3.org/1999/xhtml';
  let head: Element | null = doc.querySelector('head');
  if (!head) {
    head = doc.createElementNS(ns, 'head');
    root.insertBefore(head, root.firstChild);
  }
  if (head.querySelector('meta[data-lux-csp]')) return;
  const meta = doc.createElementNS(ns, 'meta');
  meta.setAttribute('http-equiv', 'Content-Security-Policy');
  meta.setAttribute('content', EPUB_SECTION_CSP);
  meta.setAttribute('data-lux-csp', '');
  head.insertBefore(meta, head.firstChild);
}
