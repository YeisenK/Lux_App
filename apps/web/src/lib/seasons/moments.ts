/**
 * Momentos de gracia: prácticas ligadas a un día y a veces a una hora concreta (la Hora de Gracia del 8 de
 * diciembre, la indulgencia de la Porciúncula, la bendición Urbi et Orbi…). A diferencia de las temporadas
 * (`seasons.ts`, periodos de días), aquí importa la ventana horaria: Inicio los anuncia la víspera, los muestra
 * «Ahora» mientras duran y hay un aviso un poco antes de empezar.
 *
 * Las fechas móviles se calculan desde la Pascua (liturgy.ts); las horas son locales salvo `zone` (p. ej. Roma).
 * Los textos son de redacción propia y no prometen gracias: describen la práctica y su fundamento.
 */
import { easterSunday } from '@bc/shared';
import { shiftIso, zonedInstant } from '../daily/date';

export type MomentDate = { kind: 'fixed'; month: number; day: number } | { kind: 'easter'; offset: number };

export interface GraceMomentDef {
  id: string;
  name: string;
  /** Una línea para la tarjeta de Inicio */
  summary: string;
  date: MomentDate;
  /** Inicio y fin (HH:MM). Sin `start`, dura todo el día. `endDays` alarga la ventana a días siguientes. */
  start?: string;
  end?: string;
  endDays?: number;
  /** Zona horaria de la hora indicada (por omisión, la del usuario) */
  zone?: string;
  /** Calendarios en que aplica (por omisión, todos) */
  calendars?: string[];
  art: string | string[];
  /** Qué es y de dónde viene */
  about: string;
  /** Cómo vivirlo, paso a paso */
  steps: string[];
  /** Condiciones de la indulgencia, si la hay */
  indulgence?: string;
  prayers: string[];
  novenas: string[];
  readings: { label: string; ref: string }[];
  /** Nota de prudencia (piedad popular, revelaciones privadas…) */
  note?: string;
}

/** Condiciones habituales de la indulgencia plenaria (Enchiridion Indulgentiarum, normas 20 y 23). */
export const USUAL_CONDITIONS =
  'Con las condiciones habituales: confesión sacramental y comunión eucarística (unos días antes o después), oración por las intenciones del Papa (por ejemplo un Padrenuestro y un Avemaría) y el rechazo de todo apego al pecado, incluso venial. Si falta alguna, la indulgencia es parcial.';

export const MOMENTS: GraceMomentDef[] = [
  {
    id: 'hora-de-gracia',
    name: 'Hora de Gracia',
    summary: 'Una hora de oración a la Virgen en la solemnidad de la Inmaculada, de 12:00 a 13:00.',
    date: { kind: 'fixed', month: 12, day: 8 },
    start: '12:00',
    end: '13:00',
    art: ['virgen:inmaculada-tiepolo', 'saint:inmaculada-concepcion', 'novena:inmaculada-concepcion'],
    about:
      'El 8 de diciembre de 1947, en Montichiari (Italia), la vidente Pierina Gilli refirió que la Virgen pedía dedicar a la oración la hora del mediodía de la fiesta de la Inmaculada: la «Hora de Gracia». Desde entonces muchos fieles en todo el mundo se recogen a esa hora, cada uno en su hora local, para pedir la conversión propia y la del mundo.',
    steps: [
      'Busca un lugar tranquilo entre las 12:00 y las 13:00 y aparta el teléfono, la televisión y las visitas durante esa hora.',
      'Ponte en presencia de Dios y ofrece la hora por medio de la Virgen Inmaculada.',
      'Reza tres veces el salmo 51 (Miserere), si puedes con los brazos en cruz.',
      'Presenta a la Virgen tus intenciones: tu conversión, tu familia, los enfermos, los que no conocen a Dios.',
      'Dedica el resto del tiempo al Rosario, a leer el Evangelio de la fiesta o a estar en silencio con ella.',
      'Si puedes, haz la hora ante el Santísimo en una iglesia.',
    ],
    prayers: ['acordaos', 'magnificat', 'bajo-tu-amparo', 'salve'],
    novenas: ['inmaculada-concepcion'],
    readings: [
      { label: 'Miserere (rézalo tres veces)', ref: 'Sal 51,3-19' },
      { label: 'Evangelio de la Inmaculada', ref: 'Lc 1,26-38' },
      { label: 'Llena de gracia', ref: 'Ef 1,3-12' },
    ],
    note:
      'Es una devoción privada nacida de las experiencias de Pierina Gilli (Rosa Mística). La Iglesia no obliga a creer en revelaciones privadas; en 2024 el Dicasterio para la Doctrina de la Fe dio el nihil obstat a la espiritualidad de María Rosa Mística. La hora no sustituye a la Misa de la solemnidad, que es de precepto.',
  },
  {
    id: 'porciuncula',
    name: 'Indulgencia de la Porciúncula',
    summary: 'El «Perdón de Asís»: indulgencia plenaria del mediodía del 1 de agosto a la medianoche del 2.',
    date: { kind: 'fixed', month: 8, day: 1 },
    start: '12:00',
    end: '24:00',
    endDays: 1,
    art: ['saint:francisco-de-asis', 'novena:san-francisco-de-asis'],
    about:
      'San Francisco de Asís pidió al Señor, en la pequeña iglesia de la Porciúncula, el perdón para cuantos la visitaran arrepentidos; el papa Honorio III lo aprobó en 1216. Hoy la indulgencia puede ganarse en cualquier iglesia parroquial o franciscana, una vez, desde el mediodía del 1 de agosto hasta la medianoche del 2.',
    steps: [
      'Visita una iglesia parroquial (o franciscana) entre el mediodía del 1 de agosto y la medianoche del 2.',
      'Reza allí un Padrenuestro y el Credo.',
      'Cumple las condiciones habituales (confesión, comunión, oración por el Papa) en los días cercanos.',
      'Puedes aplicarla por ti o por un difunto.',
    ],
    indulgence: USUAL_CONDITIONS,
    prayers: ['padre-nuestro', 'credo-apostoles', 'oracion-por-la-paz-san-francisco', 'intenciones-papa'],
    novenas: [],
    readings: [
      { label: 'El hijo pródigo', ref: 'Lc 15,11-32' },
      { label: 'Venid a mí', ref: 'Mt 11,25-30' },
    ],
  },
  {
    id: 'difuntos-octava',
    name: 'Indulgencia por los difuntos',
    summary: 'Del 1 al 8 de noviembre: visita el cementerio y reza por tus difuntos.',
    date: { kind: 'fixed', month: 11, day: 1 },
    endDays: 7,
    art: ['saint:fieles-difuntos', 'category:difuntos', 'novena:por-los-difuntos'],
    about:
      'Durante los ocho primeros días de noviembre la Iglesia concede indulgencia plenaria, aplicable solo a las almas del purgatorio, a quien visite un cementerio y rece, aunque sea mentalmente, por los difuntos. El 2 de noviembre se gana también visitando una iglesia u oratorio y rezando el Padrenuestro y el Credo.',
    steps: [
      'Visita un cementerio cualquier día del 1 al 8 de noviembre y reza por los difuntos (una vez al día).',
      'El 2 de noviembre, visita además una iglesia y reza un Padrenuestro y el Credo.',
      'Cumple las condiciones habituales en los días cercanos.',
      'Ofrece una Misa por tus difuntos y nómbralos en voz alta en la oración.',
    ],
    indulgence: USUAL_CONDITIONS,
    prayers: ['requiem-aeternam', 'oracion-por-un-difunto', 'padre-nuestro', 'credo-apostoles'],
    novenas: ['por-los-difuntos'],
    readings: [
      { label: 'Las almas de los justos', ref: 'Sb 3,1-9' },
      { label: 'Yo soy la resurrección', ref: 'Jn 11,17-27' },
    ],
  },
  {
    id: 'mananitas-guadalupe',
    name: 'Mañanitas a la Virgen de Guadalupe',
    summary: 'La noche del 11 al 12 de diciembre México canta a su Madre a medianoche.',
    date: { kind: 'fixed', month: 12, day: 11 },
    start: '23:00',
    end: '01:00',
    endDays: 1,
    calendars: ['mx'],
    art: ['saint:nuestra-senora-de-guadalupe', 'novena:guadalupe'],
    about:
      'En la víspera de la fiesta de Nuestra Señora de Guadalupe, parroquias y familias de todo México se reúnen a medianoche para cantarle las Mañanitas, rezar el Rosario y celebrar la Misa del día 12, en recuerdo de las apariciones a san Juan Diego en el Tepeyac (1531).',
    steps: [
      'Únete a las Mañanitas de tu parroquia o, en casa, ante una imagen de la Virgen.',
      'Reza el Rosario en familia antes de la medianoche.',
      'A las 12:00 de la noche, canta o reza a la Virgen y ofrécele tu familia y tu patria.',
      'Si puedes, participa en la Misa del 12 de diciembre.',
    ],
    prayers: ['salve', 'bajo-tu-amparo', 'acordaos'],
    novenas: ['guadalupe'],
    readings: [
      { label: 'La Visitación', ref: 'Lc 1,39-48' },
      { label: 'La mujer vestida de sol', ref: 'Ap 11,19-12,1' },
    ],
  },
  {
    id: 'urbi-et-orbi-navidad',
    name: 'Bendición Urbi et Orbi',
    summary: 'El Papa bendice a la ciudad y al mundo el día de Navidad, a las 12:00 de Roma.',
    date: { kind: 'fixed', month: 12, day: 25 },
    start: '12:00',
    end: '12:45',
    zone: 'Europe/Rome',
    art: ['prayer:oracion-por-el-papa-y-la-iglesia', 'prayer:intenciones-papa'],
    about:
      'En Navidad y en Pascua el Papa imparte desde la logia de San Pedro la bendición «a la ciudad y al mundo». Quien la recibe con devoción, también por televisión, radio o internet en directo, puede ganar la indulgencia plenaria.',
    steps: [
      'Sintoniza la transmisión en directo desde el Vaticano.',
      'Recibe la bendición con devoción: puedes santiguarte o arrodillarte.',
      'Cumple las condiciones habituales en los días cercanos.',
    ],
    indulgence: USUAL_CONDITIONS,
    prayers: ['oracion-por-el-papa-y-la-iglesia', 'intenciones-papa'],
    novenas: [],
    readings: [{ label: 'El Verbo se hizo carne', ref: 'Jn 1,1-18' }],
  },
  {
    id: 'urbi-et-orbi-pascua',
    name: 'Bendición Urbi et Orbi',
    summary: 'El Papa bendice a la ciudad y al mundo el Domingo de Pascua, a las 12:00 de Roma.',
    date: { kind: 'easter', offset: 0 },
    start: '12:00',
    end: '12:45',
    zone: 'Europe/Rome',
    art: ['prayer:oracion-por-el-papa-y-la-iglesia', 'prayer:intenciones-papa'],
    about:
      'En Pascua y en Navidad el Papa imparte desde la logia de San Pedro la bendición «a la ciudad y al mundo». Quien la recibe con devoción, también por televisión, radio o internet en directo, puede ganar la indulgencia plenaria.',
    steps: [
      'Sintoniza la transmisión en directo desde el Vaticano.',
      'Recibe la bendición con devoción: puedes santiguarte o arrodillarte.',
      'Cumple las condiciones habituales en los días cercanos.',
    ],
    indulgence: USUAL_CONDITIONS,
    prayers: ['oracion-por-el-papa-y-la-iglesia', 'intenciones-papa'],
    novenas: [],
    readings: [{ label: 'El sepulcro vacío', ref: 'Jn 20,1-9' }],
  },
  {
    id: 'hora-misericordia-domingo',
    name: 'Domingo de la Divina Misericordia',
    summary: 'A las 15:00, la Hora de la Misericordia en el domingo que la Iglesia le dedica.',
    date: { kind: 'easter', offset: 7 },
    start: '15:00',
    end: '16:00',
    art: ['novena:divina-misericordia', 'prayer:hora-de-la-misericordia'],
    about:
      'San Juan Pablo II instituyó en 2000 el Domingo de la Divina Misericordia, segundo de Pascua, y en 2002 concedió para ese día la indulgencia plenaria. Las tres de la tarde, hora de la muerte del Señor, es el momento que santa Faustina enseñó a dedicar a la Misericordia.',
    steps: [
      'Participa en algún acto de piedad en honor de la Divina Misericordia o, ante el Santísimo (expuesto o en el sagrario), reza un Padrenuestro y el Credo y una invocación como «Jesús misericordioso, en ti confío».',
      'A las 15:00, reza la Coronilla de la Divina Misericordia.',
      'Cumple las condiciones habituales en los días cercanos.',
    ],
    indulgence: USUAL_CONDITIONS,
    prayers: ['hora-de-la-misericordia', 'coronilla-divina-misericordia', 'padre-nuestro', 'credo-apostoles'],
    novenas: ['divina-misericordia'],
    readings: [{ label: 'Paz a vosotros', ref: 'Jn 20,19-31' }],
  },
];

export interface MomentOccurrence {
  def: GraceMomentDef;
  /** Día en que empieza (fecha local) */
  date: string;
  startAt: Date;
  endAt: Date;
  allDay: boolean;
}

const pad = (n: number) => String(n).padStart(2, '0');

function dateIn(def: GraceMomentDef, year: number): string {
  return def.date.kind === 'fixed' ? `${year}-${pad(def.date.month)}-${pad(def.date.day)}` : shiftIso(easterSunday(year), def.date.offset);
}

/** Ocurrencia del año dado (ventana con instantes reales). */
export function occurrence(def: GraceMomentDef, year: number, tz?: string | null): MomentOccurrence {
  const date = dateIn(def, year);
  const zone = def.zone ?? tz;
  const endDate = shiftIso(date, def.endDays ?? 0);
  const startAt = zonedInstant(date, def.start ?? '00:00', zone);
  // «24:00» = fin del día; una hora de fin menor que la de inicio sin endDays no se da.
  const end = def.end ?? '24:00';
  const endAt = end === '24:00' ? zonedInstant(shiftIso(endDate, 1), '00:00', zone) : zonedInstant(endDate, end, zone);
  return { def, date, startAt, endAt, allDay: !def.start };
}

const calOk = (def: GraceMomentDef, calendar?: string) => !def.calendars || def.calendars.includes(calendar ?? 'general');

/** Fin del día local en que termina el momento: hasta entonces se sigue mostrando («Fue hoy…»). */
export function shownUntil(o: MomentOccurrence, tz?: string | null): Date {
  return zonedInstant(shiftIso(localDay(new Date(o.endAt.getTime() - 1), tz), 1), '00:00', tz);
}

/**
 * Momentos que conviene mostrar ahora: en curso, terminados hoy, o que empiezan antes de `aheadHours` (por omisión, 36 h: la víspera).
 * Ordenados por inicio.
 */
export function relevantMoments(now: Date, opts: { tz?: string | null; calendar?: string; aheadHours?: number } = {}, defs: GraceMomentDef[] = MOMENTS): MomentOccurrence[] {
  const ahead = (opts.aheadHours ?? 36) * 3600_000;
  const y = now.getUTCFullYear();
  const out: MomentOccurrence[] = [];
  for (const def of defs) {
    if (!calOk(def, opts.calendar)) continue;
    for (const yy of [y - 1, y, y + 1]) {
      const o = occurrence(def, yy, opts.tz);
      if (shownUntil(o, opts.tz) > now && o.startAt.getTime() - now.getTime() <= ahead) out.push(o);
    }
  }
  return out.sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
}

/** Ocurrencias que empiezan entre dos instantes (para programar avisos). */
export function momentsStartingBetween(from: Date, to: Date, opts: { tz?: string | null; calendar?: string } = {}, defs: GraceMomentDef[] = MOMENTS): MomentOccurrence[] {
  const out: MomentOccurrence[] = [];
  for (const def of defs) {
    if (!calOk(def, opts.calendar)) continue;
    for (let yy = from.getUTCFullYear() - 1; yy <= to.getUTCFullYear() + 1; yy++) {
      const o = occurrence(def, yy, opts.tz);
      if (o.startAt >= from && o.startAt < to) out.push(o);
    }
  }
  return out.sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
}

export const momentById = (id: string) => MOMENTS.find((m) => m.id === id) ?? null;

export type MomentPhase = 'soon' | 'live' | 'past';
export const momentPhase = (o: MomentOccurrence, now: Date): MomentPhase => (now < o.startAt ? 'soon' : now < o.endAt ? 'live' : 'past');

/** Hora local (HH:MM) de un instante en la zona del usuario. */
export function localTime(d: Date, tz?: string | null): string {
  try {
    return new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...(tz ? { timeZone: tz } : {}) }).format(d);
  } catch {
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
}

/** «Hoy de 12:00 a 13:00», «Mañana desde las 12:00, hasta el 2 de agosto», «Ahora · hasta las 13:00»… */
export function momentWhen(o: MomentOccurrence, now: Date, tz?: string | null): string {
  const multi = o.endAt.getTime() - o.startAt.getTime() > 24 * 3600_000;
  const endLabel = longDay(new Date(o.endAt.getTime() - 1), tz);
  const phase = momentPhase(o, now);
  if (phase === 'live') return multi ? `Ahora · hasta el ${endLabel}` : `Ahora · hasta las ${localTime(o.endAt, tz)}`;
  if (phase === 'past') return o.allDay || multi ? `Terminó el ${endLabel}` : `Fue hoy de ${localTime(o.startAt, tz)} a ${localTime(o.endAt, tz)}`;
  const startDay = localDay(o.startAt, tz);
  const rel = startDay === localDay(now, tz) ? 'Hoy' : startDay === localDay(new Date(now.getTime() + 86400_000), tz) ? 'Mañana' : `El ${longDay(o.startAt, tz)}`;
  if (o.allDay) return multi ? `${rel}, hasta el ${endLabel}` : `${rel}, todo el día`;
  if (multi) return `${rel} desde las ${localTime(o.startAt, tz)}, hasta el ${endLabel}`;
  return `${rel} de ${localTime(o.startAt, tz)} a ${localTime(o.endAt, tz)}`;
}

function localDay(d: Date, tz?: string | null): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', ...(tz ? { timeZone: tz } : {}) }).format(d);
  } catch {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
}

function longDay(d: Date, tz?: string | null): string {
  try {
    return new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', ...(tz ? { timeZone: tz } : {}) }).format(d);
  } catch {
    return localDay(d, tz);
  }
}
