/**
 * Caché sin conexión del contenido de educadores (tabla `educatorCache` de Dexie, no sincronizada ni en copias).
 * Se borra si `me()` ya no da rol educator/admin y al cerrar sesión.
 */
import { getDb } from '../db';
import type { CatalogItem, EducatorItem } from './types';

const CATALOG = 'catalog';
const itemKey = (id: string) => `item:${id}`;

export async function saveCatalog(items: CatalogItem[]): Promise<void> {
  try { await getDb().educatorCache.put({ key: CATALOG, data: items, savedAt: Date.now() }); } catch { /* sin almacenamiento */ }
}
export async function loadCatalog(): Promise<{ items: CatalogItem[]; savedAt: number } | null> {
  try {
    const r = await getDb().educatorCache.get(CATALOG);
    return r && Array.isArray(r.data) ? { items: r.data as CatalogItem[], savedAt: r.savedAt } : null;
  } catch { return null; }
}
export async function saveItem(item: EducatorItem): Promise<void> {
  try { await getDb().educatorCache.put({ key: itemKey(item.id), data: item, savedAt: Date.now() }); } catch { /* sin almacenamiento */ }
}
export async function loadItem(id: string): Promise<{ item: EducatorItem; savedAt: number } | null> {
  try {
    const r = await getDb().educatorCache.get(itemKey(id));
    return r && r.data && typeof r.data === 'object' ? { item: r.data as EducatorItem, savedAt: r.savedAt } : null;
  } catch { return null; }
}
export async function clearEducatorCache(): Promise<void> {
  try { await getDb().educatorCache.clear(); } catch { /* sin almacenamiento */ }
}
