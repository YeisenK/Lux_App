import type { Page } from '@playwright/test';

/**
 * Prefijo de la subcarpeta donde se sirve la web (`E2E_BASE_PATH=/lux`, compilada con NEXT_PUBLIC_BASE_PATH=/lux).
 * Playwright resuelve `page.goto('/x')` contra el ORIGEN de baseURL e ignora su ruta, así que hay que anteponerlo.
 * Vacío = modo normal.
 */
export const E2E_BASE_PATH = (process.env.E2E_BASE_PATH ?? '').replace(/\/+$/, '');

/** Ruta del sitio con el prefijo de la subcarpeta (rutas absolutas; deja pasar URLs completas). */
export const at = (p: string) => (E2E_BASE_PATH && p.startsWith('/') && !p.startsWith('//') ? E2E_BASE_PATH + p : p);

/** `page.goto` que respeta E2E_BASE_PATH. */
export const go = (page: Page, p: string) => page.goto(at(p));
