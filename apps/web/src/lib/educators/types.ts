export type ItemKind = 'topic' | 'source' | 'slides';
export interface CatalogItem {
  id: string;
  kind: ItemKind;
  title: string;
  summary: string;
  tags: string[];
  status: 'draft' | 'review';
  updatedAt: string | number;
}
export interface ItemSource { label: string; url?: string }
export interface EducatorItem extends CatalogItem {
  body: string;
  sources: ItemSource[];
}
export interface EducatorRequest {
  status: 'pending' | 'approved' | 'rejected';
  institution: string;
  level: string;
  reason: string;
  note?: string | null;
  createdAt: string | number;
}
export const KIND_LABEL: Record<ItemKind, string> = { topic: 'Temas', source: 'Fuentes', slides: 'Presentaciones' };
