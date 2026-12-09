/** Carga con caché: red primero y, sin conexión, lo guardado en IndexedDB. Un 403 borra la caché (ya no hay rol). */
import { isApiError } from '../account/api';
import { educatorApi } from './api';
import { clearEducatorCache, loadCatalog, loadItem, saveCatalog, saveItem } from './cache';
import type { CatalogItem, EducatorItem } from './types';

export interface Loaded<T> { data: T; fromCache: boolean; savedAt?: number }

async function guarded<T>(online: () => Promise<Loaded<T>>, offline: () => Promise<Loaded<T> | null>): Promise<Loaded<T>> {
  try {
    return await online();
  } catch (e) {
    if (isApiError(e) && e.status === 403) await clearEducatorCache();
    if (isApiError(e) && (e.offline || e.status >= 500)) {
      const c = await offline();
      if (c) return c;
    }
    throw e;
  }
}

export const loadCatalogCached = (): Promise<Loaded<CatalogItem[]>> =>
  guarded(
    async () => {
      const { items } = await educatorApi.catalog();
      await saveCatalog(items);
      return { data: items, fromCache: false };
    },
    async () => {
      const c = await loadCatalog();
      return c ? { data: c.items, fromCache: true, savedAt: c.savedAt } : null;
    },
  );

export const loadItemCached = (id: string): Promise<Loaded<EducatorItem>> =>
  guarded(
    async () => {
      const { item } = await educatorApi.item(id);
      await saveItem(item);
      return { data: item, fromCache: false };
    },
    async () => {
      const c = await loadItem(id);
      return c ? { data: c.item, fromCache: true, savedAt: c.savedAt } : null;
    },
  );
