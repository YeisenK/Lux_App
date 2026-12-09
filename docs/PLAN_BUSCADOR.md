# Plan: buscador al estilo Bible Gateway

Objetivo: un buscador único que entienda citas escritas de cualquier forma («jua 3,16», «evangelio de juan 3», «genisis 1»),
nombres de oraciones con faltas o juntas («salbe», «padrenuestro», «yo confieso») y que muestre arriba el **mejor resultado**.

Decisiones tomadas (2026-12-08):
- Libro solo («juan», «romanos») → **tarjeta «Abrir Juan»** encima de los resultados de texto (no secuestra la búsqueda).
- Prefijo ambiguo («ju 3», «jo 1», «ma 5») → se elige el más probable por una tabla de prioridad y se muestran **chips** con las alternativas.
- Sugerencias mientras se escribe: **sí**, en esta tanda.

## Fase 1. Citas flexibles (`packages/shared/src/reference.ts`, `canon.ts`)

1. **Prefijo de libro** (≥2 letras): si identifica un solo libro, vale («jua»→Juan, «gene»→Génesis, «ecle»→Eclesiastés).
   Si es ambiguo, tabla `BOOK_PREFIX_PRIORITY` (Evangelios > NT > AT protocanónico > deuterocanónicos) y la API devuelve las alternativas.
   Nueva función `resolveBookLoose(token) → { book, alternatives[], how: 'exact'|'prefix'|'fuzzy' } | null`. `resolveBook` no cambia.
2. **Relleno**: «evangelio de/según (san)», «san», «santo», «carta (de san pablo) a los», «libro de(l)», «profeta». Ordinales: «primera/1ª/1a/1.ª/primer» → 1, «segunda/2ª» → 2, «tercera» → 3, también «primera de juan», «1 carta de juan».
3. **Faltas en el nombre**: Damerau-Levenshtein ≤1 (≤2 si el nombre tiene ≥7 letras), solo contra nombres y alias, nunca en palabras de <4 letras.
4. **Libro sin capítulo**: `tryParseReferences` sigue devolviendo `null` (no es cita). Nueva `detectBook(q)` para la tarjeta «Abrir libro».
5. Tests en tabla (`reference.test.ts`): todos los casos que ya pasan y los nuevos.

## Fase 2. Oraciones tolerantes (`apps/web/src/lib/prayers/search.ts`)

1. **Compuestos**: comparar también la versión sin espacios de título/alias («padrenuestro», «avemaria»).
2. **Faltas**: distancia ≤1/≤2 solo en título, alias, santos y etiquetas; puntúa menos que el acierto exacto.
3. **Incipit** (primera línea del texto) como campo de peso alto.
4. **Alias curados** en los JSON de `tools/ingest/sources/prayers` (`altTitles`): Yo confieso/Yo pecador/Confiteor, Acuérdate/Acordaos/Memorare,
   Regina caeli/coeli, Pater noster, Dios te salve Reina y Madre, El ángel del Señor, Gloria Patri, Símbolo de los Apóstoles, Líbrame Jesús… Subir `PRAYERS_VERSION` y regenerar con `pnpm --filter @bc/ingest run prayers`.

## Fase 3. Búsqueda rápida unificada (`components/Search.tsx`)

1. `lib/search/resolve.ts`: `resolveQuery(q, catalogs)` puro y síncrono → `{ kind: 'reference'|'best'|'book'|'text', … }` en ese orden de prioridad.
2. Tarjeta **«Mejor resultado»** (oración, novena, santo, obra) arriba; secciones ordenadas por fuerza de coincidencia.
3. **Sugerencias** mientras se escribe (libros, oraciones, santos, recientes), accesibles con teclado (combobox ARIA).
4. **«¿Quisiste decir…?»** con el vocabulario de MiniSearch; si no hay resultados, pasa sola a «Aproximada» y lo avisa.
5. **Recientes** en `localStorage` (`bc.search.recent`, máx. 10, borrables).
6. `GoToBox` usa el mismo resolvedor.

## Fase 4. Aceptación

Batería `lib/search/acceptance.test.ts` (~60 consultas → primer resultado esperado). Los enlaces `/buscar/?…` antiguos siguen funcionando.
