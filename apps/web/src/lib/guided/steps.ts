/**
 * Pasos de un rezo guiado (pantalla completa, un paso cada vez, con voz y modo TV): la oración de hoy por los
 * difuntos de «En memoria» y un día de novena (el novenario). Funciones puras: el reproductor solo los recorre.
 */
import { novenaAudioKey, NOVENAS_WITH_VOICE, type Novena, type PrayerStep } from '@bc/shared';
import type { PrayerCatalog } from '../prayers/catalog';

export interface GuidedStep {
  id: string;
  /** prayer: del catálogo (texto en el catálogo); text: texto propio; reading: cita bíblica (texto de la Biblia instalada) */
  kind: 'prayer' | 'text' | 'reading';
  /** Rótulo pequeño encima («Oración inicial», «Día 3»…) */
  eyebrow?: string;
  title: string;
  prayerId?: string;
  /** Texto propio (Markdown seguro) */
  text?: string;
  /** Cita para kind = reading */
  ref?: string;
  /** Clave del audio, si lo hay */
  clip?: string;
  /** Veces que se reza (p. ej. 3 Ave Marías) */
  times?: number;
}

/** Sustituye «N.» por el nombre de la persona (si lo hay) en lo que se ve. */
export function withName(text: string, name?: string | null): string {
  if (!name) return text;
  return text.replace(/\bN\.(?=[\s,;:)]|$)/g, name).replace(/\s+\(o a todos los fieles difuntos\)/g, '');
}

const prayerStep = (cat: PrayerCatalog, id: string, extra: Partial<GuidedStep> = {}): GuidedStep => ({
  id: `p-${id}-${extra.id ?? ''}`,
  kind: 'prayer',
  title: cat.prayerById.get(id)?.title ?? id,
  prayerId: id,
  clip: `prayer:${id}`,
  ...extra,
});

/** Oración de hoy por los difuntos: señal, encomienda con los nombres, De profundis, Padre Nuestro, Ave María, Descanso eterno. */
export function memorialTodaySteps(cat: PrayerCatalog, names: string): GuidedStep[] {
  const has = (id: string) => cat.prayerById.has(id);
  const steps: GuidedStep[] = [];
  if (has('senal-de-la-cruz')) steps.push(prayerStep(cat, 'senal-de-la-cruz', { id: 'inicio' }));
  steps.push({
    id: 'encomienda',
    kind: 'text',
    eyebrow: 'Encomienda',
    title: 'Te los encomiendo',
    text: names
      ? `Señor, Dios de vivos y no de muertos, te encomiendo a **${names}**. Tú los conoces y los amas más que yo. Perdona sus faltas y llévalos a tu casa, donde ya no hay llanto ni dolor. Amén.`
      : 'Señor, Dios de vivos y no de muertos, te encomiendo a todos los fieles difuntos, y en especial a quienes nadie recuerda. Llévalos a tu casa, donde ya no hay llanto ni dolor. Amén.',
  });
  if (has('de-profundis')) steps.push(prayerStep(cat, 'de-profundis', { eyebrow: 'Salmo 129 (130)' }));
  if (has('padre-nuestro')) steps.push(prayerStep(cat, 'padre-nuestro'));
  if (has('ave-maria')) steps.push(prayerStep(cat, 'ave-maria'));
  if (has('requiem-aeternam')) steps.push(prayerStep(cat, 'requiem-aeternam', { eyebrow: 'Por los difuntos' }));
  if (has('senal-de-la-cruz')) steps.push(prayerStep(cat, 'senal-de-la-cruz', { id: 'fin' }));
  return steps;
}

/** Un día de una novena: apertura, lectura, meditación y oración del día, y cierre. «N.» se sustituye por `name`. */
export function novenaDaySteps(cat: PrayerCatalog, novena: Novena, day: number, name?: string | null): GuidedStep[] {
  const d = novena.days.find((x) => x.day === day) ?? novena.days[day - 1];
  if (!d) return [];
  const voiced = NOVENAS_WITH_VOICE.includes(novena.id);
  const key = (part: string) => (voiced ? novenaAudioKey(novena.id, part) : undefined);
  const fromStep = (st: PrayerStep, i: number, part: 'open' | 'close', eyebrow: string): GuidedStep =>
    'prayer' in st
      ? prayerStep(cat, st.prayer, { id: `${part}${i}`, eyebrow, ...(st.title ? { title: st.title } : {}), ...(st.times && st.times > 1 ? { times: st.times } : {}) })
      : { id: `${part}${i}`, kind: 'text', eyebrow, title: st.title ?? (part === 'open' ? 'Oración inicial' : 'Oración final'), text: withName(st.text, name), clip: key(`${part}:${i}`) };
  const eb = `Día ${d.day} de ${novena.days.length}`;
  return [
    ...novena.opening.map((st, i) => fromStep(st, i, 'open', 'Para comenzar')),
    ...(d.reading ? [{ id: 'lectura', kind: 'reading' as const, eyebrow: eb, title: 'Lectura', ref: d.reading, clip: key(`day:${d.day}:reading`) }] : []),
    { id: 'meditacion', kind: 'text', eyebrow: eb, title: d.title ?? 'Meditación', text: withName(d.reflection, name), clip: key(`day:${d.day}:reflection`) },
    { id: 'oracion-dia', kind: 'text', eyebrow: eb, title: 'Oración del día', text: withName(d.prayer, name), clip: key(`day:${d.day}:prayer`) },
    ...novena.closing.map((st, i) => fromStep(st, i, 'close', 'Para terminar')),
  ];
}

/** «Paso 3 de 8: Padre Nuestro» */
export const guidedLabel = (i: number, total: number, title: string) => `Paso ${i + 1} de ${total}: ${title}`;
