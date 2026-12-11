/**
 * Origen del contenido descargable (catálogo, paquetes y fondos).
 *
 * Por defecto sale del repositorio oficial en GitHub (`OFFICIAL_CATALOG_URL`). Con `NEXT_PUBLIC_CONTENT_BASE`
 * (p. ej. `/lux/content/` o `https://ejemplo.org/content/`) la web lo pide a ese origen: la compilación lo
 * copia a `out/content/` (scripts/copy-content.mjs). Vacío en el APK: comportamiento de siempre.
 * Los `url` de los paquetes del catálogo son relativos (`packs/x.json.gz`) y se resuelven contra el catálogo.
 */
import { OFFICIAL_CATALOG_URL } from '@bc/shared';

/** Base configurada, con barra final, o `''` si no hay. Se lee al llamar (Next sustituye la variable al compilar). */
export function contentBase(): string {
  const v = (process.env.NEXT_PUBLIC_CONTENT_BASE ?? '').trim();
  return v ? v.replace(/\/+$/, '') + '/' : '';
}

/** Catálogo oficial: el del origen propio si está configurado y, si no, el de GitHub. */
export function officialCatalogUrl(): string {
  const b = contentBase();
  return b ? b + 'catalog.json' : OFFICIAL_CATALOG_URL;
}

/** Carpeta de los fondos de pantalla (con barra final). */
export function wallpapersBase(): string {
  const b = contentBase();
  return b ? b + 'wallpapers/' : new URL('wallpapers/', OFFICIAL_CATALOG_URL).toString();
}

/** Carpeta de las fichas ampliadas de los santos (con barra final): `<id>.json` e `img/<id>.webp`. */
export function saintsContentBase(): string {
  const b = contentBase();
  return b ? b + 'saints/' : new URL('saints/', OFFICIAL_CATALOG_URL).toString();
}
