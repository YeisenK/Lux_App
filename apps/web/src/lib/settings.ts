/** Temas de la app. `black` (Negro, OLED, acento plata) y `graphite` (Grafito, acento bronce) son oscuros sobrios. */
export type AppTheme = 'light' | 'dark' | 'sepia' | 'black' | 'graphite';

export interface UserSettings {
  theme: AppTheme | 'system';
  /** Revisión del tema por defecto: 2 = el oscuro por defecto es «Negro» (antes «Oscuro» azul). */
  themeRev?: number;
  fontScale: number;
  lineHeight: number;
  margin: 'narrow' | 'normal' | 'wide';
  readingMode: 'chapter' | 'verse' | 'continuous';
  defaultVersion: string | null;
  parallelVersions: string[];
  /** Mostrar Biblias que no están en español (ni la Vulgata latina). Por defecto no. */
  showOtherLanguageBibles: boolean;
  /** Biblia con la que se muestra el versículo del día (null = la versión por defecto) */
  dailyBible: string | null;
  /** Qué se muestra como versículo del día: el Evangelio de la Misa (si hay datos) o el ciclo temático */
  verseMode: 'gospel' | 'cycle';
  /** Zona horaria IANA opcional; null = la del dispositivo */
  timeZone: string | null;
  /** Calendario litúrgico: 'general' o un propio ('mx'). Por defecto México. */
  calendar: string;
  /** Traslados nacionales: null = el valor por defecto del calendario elegido (México: Epifanía y Ascensión en domingo, Corpus en jueves) */
  epiphanySunday: boolean | null;
  ascensionSunday: boolean | null;
  corpusSunday: boolean | null;
  /** Notificaciones locales */
  notifyEnabled: boolean;
  /** Versículo del día. Se apaga solo si la persona activó los avisos desde otra pantalla (p. ej. solo las fiestas de sus santos). */
  notifyVerse: boolean;
  notifyVerseTime: string; // HH:MM
  notifyReading: boolean;
  notifyReadingTime: string;
  notifyPrayer: boolean;
  notifyPrayerTime: string;
  /** Notificaciones litúrgicas (generadas desde el calendario; máx. 2 al día) */
  /** Fiestas de los santos elegidos por la persona, y aviso la víspera */
  notifyCompanions: boolean;
  notifyCompanionsTime: string;
  notifyCompanionsEve: boolean;
  /** «En memoria»: aniversarios de los difuntos encomendados. El nombre solo sale en el aviso si se activa `notifyMemorialsNames`. */
  notifyMemorials: boolean;
  notifyMemorialsTime: string;
  notifyMemorialsEve: boolean;
  notifyMemorialsNames: boolean;
  notifySaint: boolean;
  notifySaintTime: string;
  notifyCelebrations: boolean;
  notifyCelebrationsTime: string;
  notifySeasons: boolean;
  notifySeasonsTime: string;
  notifySeasonContent: boolean;
  notifyNovenas: boolean;
  notifyNovenasTime: string;
  notifyRosary: boolean;
  notifyRosaryTime: string;
  // ── Oración ──
  /** Santo Rosario: con cuentas en pantalla o con un rosario propio */
  rosaryMode: 'digital' | 'physical';
  /** Rosario físico: mostrar la guía de qué cuenta tomar y la explicación de cómo usar el rosario */
  rosaryPhysicalGuide: boolean;
  /** Rosario físico: el audio de «diez Ave Marías» suena diez veces seguidas (tres en las cuentas iniciales) */
  rosaryRepeatAves: boolean;
  rosaryReflections: boolean;
  rosaryPassages: boolean;
  /** ids de `RosaryExtra` activados (la oración de Fátima es «fatima») */
  rosaryExtras: string[];
  /** Rezar el Rosario en latín: oraciones y anuncios de los misterios en latín (pasajes y reflexiones siguen en español) */
  rosaryLatin: boolean;
  /** Modelo de rosario del Rosario digital (ids de ROSARY_LOOKS) */
  rosaryLook: 'rojo' | 'oro' | 'plata' | 'madera' | 'perla' | 'azul' | 'rosa' | 'azabache';
  /** Estilo del widget «Versículo del día» (Android): ids de WIDGET_STYLES */
  widgetStyle: 'negro' | 'noche' | 'grafito' | 'claro' | 'pergamino' | 'translucido' | 'dinamico';
  /** Variantes elegidas por oración: { "padre-nuestro": "espana" } */
  prayerVariants: Record<string, string>;
  /** Paquete de audio (voz) para oír las oraciones; null = sin voz */
  prayerVoice: string | null;
  /** Reproducir automáticamente el audio de cada paso del Rosario */
  rosaryAutoplay: boolean;
  /** Tamaño de letra en las pantallas de oración (independiente del lector bíblico) */
  prayerFontScale: number;
  /** Mostrar el texto latino debajo cuando exista */
  prayerShowLatin: boolean;
  /** Modo sencillo: letra grande, botones enormes, inicio y navegación reducidos (pensado para personas mayores). */
  simpleMode: boolean;
  /** Santo fijado en cada tarjeta de Inicio (id de tarjeta → id de santo). Sin entrada: uno distinto cada día. */
  homeSaints: Record<string, string>;
  /** Atajos elegidos, en orden (lib/shortcuts.ts); null = los de fábrica */
  shortcuts: string[] | null;
  /** Tarjetas visibles en Inicio, en orden y con tamaño (lib/home/cards.ts); null = por defecto. También admite el formato antiguo: solo ids. */
  homeLayout: Array<string | { id: string; size: 'small' | 'large' }> | null;
}

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'black', // Negro por defecto (desde 0.7.1); el usuario puede elegir Oscuro azul, Grafito, Claro, Sepia o el del sistema
  themeRev: 2,
  fontScale: 1,
  lineHeight: 1.7,
  margin: 'normal',
  readingMode: 'chapter',
  defaultVersion: 'BLL', // Biblia en español incluida en la app (completa); si no está, el lector usa la primera en español
  parallelVersions: [],
  showOtherLanguageBibles: false,
  dailyBible: null,
  verseMode: 'gospel',
  timeZone: null,
  calendar: 'mx',
  epiphanySunday: null,
  ascensionSunday: null,
  corpusSunday: null,
  notifyEnabled: false,
  notifyVerse: true,
  notifyVerseTime: '08:00',
  notifyReading: false,
  notifyReadingTime: '20:00',
  notifyPrayer: false,
  notifyPrayerTime: '07:00',
  notifyCompanions: false,
  notifyCompanionsTime: '08:00',
  notifyCompanionsEve: false,
  notifyMemorials: false,
  notifyMemorialsTime: '08:00',
  notifyMemorialsEve: false,
  notifyMemorialsNames: false,
  notifySaint: false,
  notifySaintTime: '07:30',
  notifyCelebrations: false,
  notifyCelebrationsTime: '08:00',
  notifySeasons: false,
  notifySeasonsTime: '08:00',
  notifySeasonContent: false,
  notifyNovenas: false,
  notifyNovenasTime: '09:00',
  notifyRosary: false,
  notifyRosaryTime: '19:00',
  rosaryMode: 'digital',
  rosaryPhysicalGuide: true,
  rosaryRepeatAves: false,
  rosaryReflections: true,
  rosaryPassages: true,
  rosaryExtras: ['fatima'],
  rosaryLatin: false,
  rosaryLook: 'rojo',
  widgetStyle: 'negro',
  prayerVariants: {},
  prayerVoice: 'audio.oraciones.fraile', // voz Fraile incluida en la app
  rosaryAutoplay: false,
  prayerFontScale: 1,
  prayerShowLatin: false,
  simpleMode: false,
  shortcuts: null,
  homeSaints: {},
  homeLayout: null,
};

/** Tamaños mínimos de letra con el modo sencillo activo (no modifican lo guardado: al salir vuelven los del usuario). */
export const SIMPLE_MIN_FONT_SCALE = 1.25;
export const SIMPLE_MIN_PRAYER_SCALE = 1.4;

/** Escalas de letra efectivas: con el modo sencillo se garantiza un mínimo grande. */
export function effectiveScales(s: Pick<UserSettings, 'simpleMode' | 'fontScale' | 'prayerFontScale'>): { font: number; prayer: number } {
  const prayer = s.prayerFontScale ?? 1;
  return s.simpleMode ? { font: Math.max(s.fontScale, SIMPLE_MIN_FONT_SCALE), prayer: Math.max(prayer, SIMPLE_MIN_PRAYER_SCALE) } : { font: s.fontScale, prayer };
}

/** Oraciones básicas del modo sencillo, en orden (las que no existan en el devocionario se omiten). */
export const SIMPLE_PRAYER_IDS = ['senal-de-la-cruz', 'padre-nuestro', 'ave-maria', 'gloria', 'credo-apostoles', 'angel-de-la-guarda', 'san-miguel-arcangel', 'salve', 'acto-de-contricion'];

export const SETTINGS_KEY = 'bc.settings';

export function mergeSettings(base: UserSettings, patch: Partial<UserSettings> | null | undefined): UserSettings {
  // Ajustes guardados antes de los calendarios propios: sus traslados eran los valores por defecto de entonces, no una elección; pasan a depender del calendario.
  const legacy = patch && !('calendar' in patch) && ('epiphanySunday' in patch || 'corpusSunday' in patch || 'ascensionSunday' in patch);
  const out = { ...base, ...(legacy ? { ...patch, epiphanySunday: null, ascensionSunday: null, corpusSunday: null } : (patch ?? {})) };
  // Ajustes de antes de la 0.7.1: «Oscuro» (azul) era el valor por defecto, no una elección; pasa a «Negro» una sola vez.
  if (patch && (patch.themeRev ?? 0) < 2) {
    if (patch.theme === 'dark' || patch.theme === undefined) out.theme = 'black';
    out.themeRev = 2;
  }
  return out;
}

export function resolveTheme(theme: UserSettings['theme'], prefersDark: boolean): AppTheme {
  return theme === 'system' ? (prefersDark ? 'black' : 'light') : theme;
}

export const MARGIN_CLASS: Record<UserSettings['margin'], string> = {
  narrow: 'max-w-3xl',
  normal: 'max-w-reading',
  wide: 'max-w-[52ch] sm:max-w-[75ch]',
};

export interface LastRead {
  version: string;
  book: string;
  chapter: number;
  verse?: number | null;
}
export const LAST_READ_KEY = 'bc.lastRead';
