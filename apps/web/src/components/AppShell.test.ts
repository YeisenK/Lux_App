import { describe, expect, it } from 'vitest';
import { destinationOf } from './AppShell';

describe('destino activo de la navegación', () => {
  it('asigna cada ruta a su destino', () => {
    expect(destinationOf('/')).toBe('inicio');
    for (const p of ['/orar/', '/oracion/', '/oraciones/', '/novena/', '/novenas/', '/rutina/', '/rutinas/', '/rosario/', '/rosario/historial/']) expect(destinationOf(p)).toBe('orar');
    for (const p of ['/leer/', '/comparar/', '/buscar/']) expect(destinationOf(p)).toBe('biblia');
    for (const p of ['/descubrir/', '/formacion/', '/catecismo/', '/galeria/', '/historia/', '/padres/', '/santuarios/', '/diccionario/']) expect(destinationOf(p)).toBe('descubrir');
    for (const p of ['/mas/', '/ajustes/', '/descargas/', '/marcadores/', '/guardados/', '/fuentes/', '/biblioteca/', '/documento/']) expect(destinationOf(p)).toBe('mas');
    expect(destinationOf('/hoy/')).toBe('inicio');
    for (const p of ['/calendario/', '/santo/']) expect(destinationOf(p)).toBe('inicio');
    for (const p of ['/favoritos/', '/diario/']) expect(destinationOf(p)).toBe('mas');
    for (const p of ['/libro/', '/importar/']) expect(destinationOf(p)).toBe('mas');
    expect(destinationOf('/desconocida/')).toBeNull();
  });
});
