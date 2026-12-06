import { CANON, type BookGroup, type CanonBook } from '@bc/shared';

/** Grupos de libros para filtrar la búsqueda (más fáciles de usar que los 9 grupos internos del canon). */
export interface SearchGroup {
  id: string;
  label: string;
  match: (b: CanonBook) => boolean;
}

const inGroups = (...g: BookGroup[]) => (b: CanonBook) => g.includes(b.group);

export const SEARCH_GROUPS: SearchGroup[] = [
  { id: 'pentateuch', label: 'Pentateuco', match: inGroups('pentateuch') },
  { id: 'historical', label: 'Libros históricos', match: inGroups('historical') },
  { id: 'wisdom', label: 'Sapienciales y Salmos', match: inGroups('wisdom') },
  { id: 'prophets', label: 'Profetas', match: inGroups('prophets') },
  { id: 'gospels', label: 'Evangelios', match: inGroups('gospels') },
  { id: 'acts', label: 'Hechos', match: inGroups('acts') },
  { id: 'epistles', label: 'Cartas', match: inGroups('pauline', 'catholic-epistles') },
  { id: 'pauline', label: 'Cartas de san Pablo', match: inGroups('pauline') },
  { id: 'catholic-epistles', label: 'Cartas católicas', match: inGroups('catholic-epistles') },
  { id: 'apocalypse', label: 'Apocalipsis', match: inGroups('apocalypse') },
  { id: 'deutero', label: 'Deuterocanónicos', match: (b) => b.deuterocanonical },
];

export function bookInGroup(osis: string, groupId: string): boolean {
  const g = SEARCH_GROUPS.find((x) => x.id === groupId);
  const b = CANON.find((x) => x.osis === osis);
  return !!g && !!b && g.match(b);
}
