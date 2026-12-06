/**
 * Tarjetas de la pantalla de Inicio (personalizable, al estilo de Samsung Health).
 * `settings.homeLayout` guarda los ids visibles en orden; null = disposición por defecto.
 */
export interface HomeCardDef {
  id: string;
  title: string;
  description: string;
  /** Visible en la disposición por defecto (y su orden es el de esta lista). */
  defaultOn: boolean;
}

export const HOME_CARDS: HomeCardDef[] = [
  { id: 'hoy', title: 'Hoy', description: 'Celebración del día y versículo o Evangelio', defaultOn: true },
  { id: 'santo', title: 'Santo del día', description: 'Imagen y vida del santo de hoy', defaultOn: true },
  { id: 'accesos', title: 'Accesos rápidos', description: 'Laudes, Rosario y novena en curso', defaultOn: true },
  { id: 'temporada', title: 'Tiempo litúrgico', description: 'Adviento, Cuaresma, Pascua…', defaultOn: true },
  { id: 'historia', title: 'Tal día como hoy', description: 'Efemérides de la historia de la Iglesia', defaultOn: true },
  { id: 'agenda', title: 'Mi oración de hoy', description: 'Tu rutina y recordatorios', defaultOn: true },
  { id: 'favoritas', title: 'Oraciones favoritas', description: 'Las que más rezas', defaultOn: true },
  { id: 'novenas', title: 'Novenas', description: 'En curso y próximas fiestas', defaultOn: true },
  { id: 'rosario', title: 'Rosario de hoy', description: 'Los misterios del día', defaultOn: true },
  { id: 'biblia', title: 'Biblia', description: 'Continuar leyendo e ir a un pasaje', defaultOn: true },
  { id: 'misa', title: 'La Santa Misa', description: 'Seguirla y entender cada momento', defaultOn: false },
  { id: 'lecturas', title: 'Lecturas de la Misa', description: 'Las lecturas de hoy', defaultOn: false },
  { id: 'horas', title: 'Oración de las Horas', description: 'La hora que toca ahora', defaultOn: false },
  { id: 'examen', title: 'Examen de conciencia', description: 'Para la noche o antes de confesarte', defaultOn: false },
  { id: 'diario', title: 'Mi diario', description: 'Escribe una reflexión o intención', defaultOn: false },
  { id: 'calendario', title: 'Calendario', description: 'Fiestas y santos del mes', defaultOn: false },
];

const KNOWN = new Set(HOME_CARDS.map((c) => c.id));

export const DEFAULT_HOME_LAYOUT: string[] = HOME_CARDS.filter((c) => c.defaultOn).map((c) => c.id);

/** Ids visibles en orden (descarta ids desconocidos o repetidos). */
export function resolveHomeLayout(layout: string[] | null | undefined): string[] {
  if (!layout) return DEFAULT_HOME_LAYOUT;
  return [...new Set(layout)].filter((id) => KNOWN.has(id));
}

/** Tarjetas ocultas, en el orden del catálogo. */
export function hiddenCards(layout: string[]): HomeCardDef[] {
  const on = new Set(layout);
  return HOME_CARDS.filter((c) => !on.has(c.id));
}

export function cardDef(id: string): HomeCardDef | undefined {
  return HOME_CARDS.find((c) => c.id === id);
}

/** Mueve un id de la posición `from` a `to`. */
export function moveCard(layout: string[], from: number, to: number): string[] {
  if (from === to || from < 0 || to < 0 || from >= layout.length || to >= layout.length) return layout;
  const next = layout.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}
