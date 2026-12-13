/**
 * Tarjetas de la pantalla de Inicio (personalizable, al estilo de Samsung Health).
 * `settings.homeLayout` guarda las tarjetas visibles en orden con su tamaño; null = disposición por defecto.
 */
export type HomeCardSize = 'small' | 'large';

/** Tarjeta colocada en el Inicio. `large` = ancho completo; `small` = media anchura (2 por fila). */
export interface HomeSlot {
  id: string;
  size: HomeCardSize;
}

/** Formato guardado: el actual (objetos) o el antiguo (solo ids → tamaño por defecto). */
export type HomeLayoutInput = Array<string | { id: string; size?: string }>;

export interface HomeCardDef {
  id: string;
  title: string;
  description: string;
  /** Visible en la disposición por defecto (y su orden es el de esta lista). */
  defaultOn: boolean;
  /** Tamaños admitidos; el primero es el de por defecto. Si se omite: solo `large`. */
  sizes?: HomeCardSize[];
}

const S: HomeCardSize[] = ['large', 'small'];

export const HOME_CARDS: HomeCardDef[] = [
  { id: 'hoy', title: 'Hoy', description: 'Celebración del día y versículo o Evangelio', defaultOn: true },
  { id: 'versiculo', title: 'Versículo del día', description: 'Una palabra de la Escritura para hoy', defaultOn: false, sizes: S },
  { id: 'santo', title: 'Santo del día', description: 'Imagen y vida del santo de hoy', defaultOn: true, sizes: S },
  { id: 'companero', title: 'Mi santo del año', description: 'El santo que te acompaña y su enseñanza', defaultOn: false, sizes: S },
  { id: 'santo-devocion', title: 'Mis santos de devoción', description: 'El que elijas, o uno distinto cada día', defaultOn: false, sizes: S },
  { id: 'santo-confirmacion', title: 'Mi santo de confirmación', description: 'El patrono de tu confirmación', defaultOn: false, sizes: S },
  { id: 'santo-bautismo', title: 'Mi santo de bautismo', description: 'El santo de tu nombre', defaultOn: false, sizes: S },
  { id: 'mis-santos', title: 'Todos mis santos', description: 'El que elijas, o uno distinto cada día entre todos', defaultOn: false, sizes: S },
  { id: 'memoria', title: 'En memoria', description: 'Tus difuntos: oración y aniversarios', defaultOn: false, sizes: S },
  { id: 'accesos', title: 'Atajos', description: 'Tus accesos directos: tú eliges cuáles', defaultOn: true },
  { id: 'temporada', title: 'Tiempo litúrgico', description: 'Adviento, Cuaresma, Pascua…', defaultOn: true, sizes: S },
  { id: 'historia', title: 'Tal día como hoy', description: 'Efemérides de la historia de la Iglesia', defaultOn: true },
  { id: 'agenda', title: 'Mi oración de hoy', description: 'Tu rutina y recordatorios', defaultOn: true },
  { id: 'favoritas', title: 'Oraciones favoritas', description: 'Las que más rezas', defaultOn: true, sizes: S },
  { id: 'novenas', title: 'Novenas', description: 'En curso y próximas fiestas', defaultOn: true, sizes: S },
  { id: 'rosario', title: 'Rosario de hoy', description: 'Los misterios del día', defaultOn: true, sizes: S },
  { id: 'biblia', title: 'Biblia', description: 'Continuar leyendo e ir a un pasaje', defaultOn: true, sizes: S },
  { id: 'misa', title: 'La Santa Misa', description: 'Seguirla y entender cada momento', defaultOn: false, sizes: S },
  { id: 'lecturas', title: 'Lecturas de la Misa', description: 'Las lecturas de hoy', defaultOn: false, sizes: S },
  { id: 'horas', title: 'Oración de las Horas', description: 'La hora que toca ahora', defaultOn: false, sizes: S },
  { id: 'examen', title: 'Examen de conciencia', description: 'Para la noche o antes de confesarte', defaultOn: false, sizes: S },
  { id: 'diario', title: 'Mi diario', description: 'Escribe una reflexión o intención', defaultOn: false, sizes: S },
  { id: 'calendario', title: 'Calendario', description: 'Fiestas y santos del mes', defaultOn: false, sizes: S },
];

const KNOWN = new Map(HOME_CARDS.map((c) => [c.id, c]));

export function cardDef(id: string): HomeCardDef | undefined {
  return KNOWN.get(id);
}

/** Tamaños que admite una tarjeta (siempre al menos uno). */
export function cardSizes(id: string): HomeCardSize[] {
  return cardDef(id)?.sizes ?? ['large'];
}

export function defaultSize(id: string): HomeCardSize {
  return cardSizes(id)[0]!;
}

export const DEFAULT_HOME_LAYOUT: HomeSlot[] = HOME_CARDS.filter((c) => c.defaultOn).map((c) => ({ id: c.id, size: defaultSize(c.id) }));

/**
 * Normaliza lo guardado: descarta ids desconocidos o repetidos; un string o un tamaño no admitido
 * se queda con el tamaño por defecto de la tarjeta. Devuelve siempre la forma nueva.
 */
export function resolveHomeLayout(layout: HomeLayoutInput | null | undefined): HomeSlot[] {
  if (!layout) return DEFAULT_HOME_LAYOUT;
  const seen = new Set<string>();
  const out: HomeSlot[] = [];
  for (const raw of layout) {
    const id = typeof raw === 'string' ? raw : raw?.id;
    if (typeof id !== 'string' || !KNOWN.has(id) || seen.has(id)) continue;
    seen.add(id);
    const size = typeof raw === 'string' ? undefined : raw.size;
    out.push({ id, size: (cardSizes(id) as string[]).includes(size ?? '') ? (size as HomeCardSize) : defaultSize(id) });
  }
  return out;
}

/** Lo que se guarda en ajustes: `null` si coincide con el defecto. */
export function layoutToSetting(layout: HomeSlot[]): HomeSlot[] | null {
  const key = (l: HomeSlot[]) => l.map((s) => `${s.id}:${s.size}`).join();
  return key(layout) === key(DEFAULT_HOME_LAYOUT) ? null : layout;
}

/** Tarjetas ocultas, en el orden del catálogo. */
export function hiddenCards(layout: HomeSlot[]): HomeCardDef[] {
  const on = new Set(layout.map((s) => s.id));
  return HOME_CARDS.filter((c) => !on.has(c.id));
}

/** Alterna entre los tamaños admitidos de la tarjeta `id`. */
export function toggleSize(layout: HomeSlot[], id: string): HomeSlot[] {
  const sizes = cardSizes(id);
  if (sizes.length < 2) return layout;
  return layout.map((s) => (s.id === id ? { id, size: sizes[(sizes.indexOf(s.size) + 1) % sizes.length]! } : s));
}

/** Mueve un elemento de la posición `from` a `to`. */
export function moveCard<T>(layout: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= layout.length || to >= layout.length) return layout;
  const next = layout.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}
