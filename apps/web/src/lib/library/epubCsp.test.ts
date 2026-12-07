import { describe, expect, it } from 'vitest';
import { addSectionCsp, EPUB_SECTION_CSP } from './epubCsp';

const parse = (xml: string) => new DOMParser().parseFromString(xml, 'application/xhtml+xml');

describe('CSP de los capítulos EPUB', () => {
  it('va la primera en <head>, antes de cualquier recurso, y una sola vez', () => {
    const doc = parse('<html xmlns="http://www.w3.org/1999/xhtml"><head><link rel="stylesheet" href="https://evil.example/c.css"/></head><body><p>x</p></body></html>');
    addSectionCsp(doc);
    addSectionCsp(doc);
    const head = doc.querySelector('head')!;
    const metas = head.querySelectorAll('meta[http-equiv="Content-Security-Policy"]');
    expect(metas).toHaveLength(1);
    expect(head.firstElementChild).toBe(metas[0]);
    expect(metas[0]!.getAttribute('content')).toBe(EPUB_SECTION_CSP);
  });

  it('crea el <head> si el capítulo no lo trae', () => {
    const doc = parse('<html xmlns="http://www.w3.org/1999/xhtml"><body><p>x</p></body></html>');
    addSectionCsp(doc);
    expect(doc.documentElement.firstElementChild?.localName).toBe('head');
    expect(doc.querySelector('meta[data-lux-csp]')).not.toBeNull();
  });

  it('no deja salir nada: sin https: ni comodines, y sin scripts', () => {
    expect(EPUB_SECTION_CSP).toContain("default-src 'none'");
    expect(EPUB_SECTION_CSP).not.toMatch(/https?:|\*|script-src/);
  });
});
