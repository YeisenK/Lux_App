/**
 * Atajos: una sola lista, elegida por la persona, para la barra lateral de escritorio y la tarjeta «Atajos» de Inicio.
 * `settings.shortcuts` guarda los ids en orden; null = los de fábrica. Los ids son estables: no renombrarlos. Ver docs/INICIO.md.
 */
export interface ShortcutDef {
  id: string;
  label: string;
  /** Qué es, en pocas palabras (editor y tarjeta de Inicio) */
  detail: string;
  href: string;
  group: ShortcutGroup;
}
export const SHORTCUT_GROUPS = { orar: 'Orar', dia: 'Cada día', santos: 'Santos', biblia: 'Biblia y lectura', descubrir: 'Descubrir', espacio: 'Mi espacio' } as const;
export type ShortcutGroup = keyof typeof SHORTCUT_GROUPS;

export const SHORTCUTS: ShortcutDef[] = [
  { id: 'rosario', label: 'Rosario', detail: 'Los misterios de hoy', href: '/rosario/', group: 'orar' },
  { id: 'horas', label: 'Liturgia de las Horas', detail: 'Laudes, Vísperas, Completas…', href: '/horas/', group: 'orar' },
  { id: 'novena', label: 'Novenas', detail: 'La que rezas o una nueva', href: '/novenas/', group: 'orar' },
  { id: 'oraciones', label: 'Oraciones', detail: 'Todo el devocionario', href: '/oraciones/', group: 'orar' },
  { id: 'rutinas', label: 'Mi plan de oración', detail: 'Tus rutinas y recordatorios', href: '/rutinas/', group: 'orar' },
  { id: 'memoria', label: 'En memoria', detail: 'Reza por tus difuntos', href: '/en-memoria/', group: 'orar' },
  { id: 'misa', label: 'La Santa Misa', detail: 'Seguirla y entenderla', href: '/misa/', group: 'orar' },
  { id: 'adoracion', label: 'Hora Santa', detail: 'Adoración de 15, 30 o 60 minutos', href: '/adoracion/', group: 'orar' },
  { id: 'via-crucis', label: 'Vía Crucis', detail: 'Las catorce estaciones', href: '/via-crucis/', group: 'orar' },
  { id: 'confesion', label: 'Confesión', detail: 'Guía para confesarse', href: '/confesion/', group: 'orar' },
  { id: 'examen', label: 'Examen de conciencia', detail: 'Privado: nada se guarda', href: '/examen/', group: 'orar' },
  { id: 'hoy', label: 'Hoy', detail: 'Lecturas y versículo del día', href: '/hoy/', group: 'dia' },
  { id: 'calendario', label: 'Calendario', detail: 'Fiestas y tiempos litúrgicos', href: '/calendario/', group: 'dia' },
  { id: 'avisos', label: 'Avisos', detail: 'Qué te recuerda Lux y cuándo', href: '/ajustes/#notificaciones', group: 'dia' },
  { id: 'santos', label: 'Mis santos', detail: 'Los santos que te acompañan', href: '/santos/', group: 'santos' },
  { id: 'explorar-santos', label: 'Explorar santos', detail: 'Por nombre, virtud o época', href: '/santos/explorar/', group: 'santos' },
  { id: 'comparar', label: 'Comparar versiones', detail: 'Lectura en paralelo', href: '/comparar/', group: 'biblia' },
  { id: 'buscar', label: 'Buscar', detail: 'Biblia, oraciones y santos', href: '/buscar/', group: 'biblia' },
  { id: 'biblioteca', label: 'Biblioteca', detail: 'Tus libros y documentos', href: '/biblioteca/', group: 'biblia' },
  { id: 'formacion', label: 'Formación', detail: 'Catecismo e itinerarios', href: '/formacion/', group: 'descubrir' },
  { id: 'galeria', label: 'Galería', detail: 'Arte sacro', href: '/galeria/', group: 'descubrir' },
  { id: 'historia', label: 'Historia de la Iglesia', detail: 'Desde Pentecostés hasta hoy', href: '/historia/', group: 'descubrir' },
  { id: 'padres', label: 'Padres y Doctores', detail: 'Vidas, obras y citas', href: '/padres/', group: 'descubrir' },
  { id: 'santuarios', label: 'Santuarios', detail: 'Mapa de peregrinación', href: '/santuarios/', group: 'descubrir' },
  { id: 'fondos', label: 'Fondos de pantalla', detail: 'Cuadros en alta resolución', href: '/fondos/', group: 'descubrir' },
  { id: 'guardados', label: 'Guardados', detail: 'Favoritas, marcadores y citas', href: '/guardados/', group: 'espacio' },
  { id: 'diario', label: 'Mi diario', detail: 'Reflexiones e intenciones', href: '/diario/', group: 'espacio' },
  { id: 'contenido', label: 'Contenido', detail: 'Biblias, voces y descargas', href: '/descargas/', group: 'espacio' },
];

const BY_ID = new Map(SHORTCUTS.map((s) => [s.id, s]));
export const MAX_SHORTCUTS = 9;
export const DEFAULT_SHORTCUTS: readonly string[] = ['rosario', 'horas', 'novena', 'santos', 'calendario', 'buscar'];

/** Lo guardado, sin desconocidos ni repetidos y con el máximo. `[]` es válido: quien no quiere atajos. */
export function resolveShortcuts(saved: readonly string[] | null | undefined): ShortcutDef[] {
  const ids = Array.isArray(saved) ? saved : DEFAULT_SHORTCUTS;
  return [...new Set(ids)].map((id) => BY_ID.get(id)).filter((s): s is ShortcutDef => !!s).slice(0, MAX_SHORTCUTS);
}

/** null si coincide con los de fábrica: así, si cambian en otra versión, le llegan a quien no los tocó. */
export function shortcutsToSetting(ids: readonly string[]): string[] | null {
  return ids.length === DEFAULT_SHORTCUTS.length && ids.every((x, i) => x === DEFAULT_SHORTCUTS[i]) ? null : [...ids];
}

export function moveShortcut(ids: readonly string[], i: number, by: -1 | 1): string[] {
  const j = i + by;
  const out = [...ids];
  if (i < 0 || i >= out.length || j < 0 || j >= out.length) return out;
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}
