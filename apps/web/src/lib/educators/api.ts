import { request } from '../account/api';
import type { CatalogItem, EducatorItem, EducatorRequest } from './types';

export const educatorApi = {
  request: () => request<{ request: EducatorRequest | null }>('GET', '/educator/request'),
  sendRequest: (b: { institution: string; level: string; reason: string }) => request<{ request: EducatorRequest }>('POST', '/educator/request', b),
  catalog: () => request<{ items: CatalogItem[] }>('GET', '/educator/catalog'),
  item: (id: string) => request<{ item: EducatorItem }>('GET', `/educator/item?id=${encodeURIComponent(id)}`),
};
