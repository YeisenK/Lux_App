/**
 * Lecturas de los Padres y Doctores de la Iglesia: solo traducciones al español de dominio público
 * o con licencia libre verificadas en es.wikisource.org (o el texto original de Wikisource si no hay traducción libre).
 * Se generan con `pnpm --filter @bc/ingest culture --only <slug>` (patrón de works.ts).
 */
import type { WorkSpec } from './build';

export const C_PADRES = 'Padres de la Iglesia';

export const WORKS_FATHERS: WorkSpec[] = [
  {
    slug: 'invocacion-a-la-divina-luz',
    title: 'Invocación a la divina luz',
    subtitle: 'Traducción española de «Lead, Kindly Light», de san John Henry Newman, por Miguel Antonio Caro',
    description: 'Poema «Lead, Kindly Light» (1833) de san John Henry Newman en la traducción española de Miguel Antonio Caro (†1909), publicada en 1889.',
    genre: 'poem',
    language: 'es',
    author: { name: 'John Henry Newman', born: '1801', died: '1890' },
    region: 'Inglaterra',
    country: 'Reino Unido',
    period: '1833 (traducción de 1889)',
    collection: C_PADRES,
    authority: 'spiritual_classic',
    edition: 'Traducciones poéticas, por D. Miguel Antonio Caro (†1909), Bogotá, Librería Americana, 1889, pp. 188-189 (escaneo Traducciones poeticas.djvu, pp. 222-223, calidad 4 en es.wikisource)',
    mainPage: 'Invocación a la divina luz',
    parts: [{ kind: 'pages', titles: [{ title: 'Invocación a la divina luz', page: 'Invocación a la divina luz' }], verse: true }],
    extraNotes: 'Traducción en dominio público de Miguel Antonio Caro (1843-1909); texto de es.wikisource transcrito y revisado (calidad 4) con secciones s1 de las páginas 222-223.',
  },
];
