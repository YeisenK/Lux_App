# Buscador de la Biblia

Pantalla `/buscar/` (`components/Search.tsx`). Todo se calcula en el dispositivo, sin conexión, sobre las Biblias instaladas en IndexedDB.

## Qué hace

1. **Referencias.** Si la consulta es una o varias referencias, se muestra el texto del pasaje directamente (como BibleGateway), con «Abrir en el lector», «Copiar» y «Compartir». Se acepta cualquier forma habitual, sin importar tildes ni mayúsculas:
   `Jn 3,16` · `juan 3:16` · `Juan 3 16` · `1 Cor 13,4-7` · `1co 13` · `Sal 23` · `salmo 23` · `Gn 1,1-2,3` · `Mt 5-7` · `Jn 3,16.18-20` · `Rom 8,28; Jn 3,16` · `Jn 3,16; 4,1` (el libro se hereda) · `Jn 3,16; 18` (mismo capítulo). Nombres y abreviaturas en español, latín e inglés (`Ioannes`, `Psalm`, `John`). Sufijos `16a`, `16ss` se ignoran.
   Los Salmos se interpretan en la numeración de la primera versión elegida y se convierten para las demás (`lib/versify.ts`). Los pasajes de más de 40 versículos se recortan y enlazan al lector.
2. **Palabras.** Insensible a tildes y mayúsculas. Modos: **Todas** (por defecto), **Cualquiera**, **Frase exacta** y **Aproximada** (tolera erratas). Una frase entre comillas (`"dios es amor"`, también «…» o “…”) se exige completa en cualquier modo y se puede mezclar con palabras sueltas (`"dios es amor" luz`). Por defecto se incluyen variantes de singular/plural («amores» encuentra «amor», «luces» encuentra «luz»; las palabras de 4 letras o menos no se tocan para no confundir «Dios» con «dio»); se desactiva en Filtros. Las coincidencias salen con `<mark>` (el texto se escapa antes de resaltar).
3. **Filtros.** Versión (una o varias), testamento, grupo de libros (Pentateuco, Históricos, Sapienciales y Salmos, Profetas, Evangelios, Hechos, Cartas, Cartas de san Pablo, Cartas católicas, Apocalipsis, Deuterocanónicos; ver `lib/search/groups.ts`) y libro. La lista «resultados por libro» se mantiene al elegir un libro, así que se puede saltar de uno a otro tocándolos. Orden bíblico por defecto (libro, capítulo, versículo, versión) u orden por relevancia. Paginación de 25.

4. **Búsqueda rápida unificada** (`docs/PLAN_BUSCADOR.md`). `lib/search/resolve.ts` decide, en este orden, qué se quiso decir: cita → mejor resultado (oración o novena cuyo título, alias o primera línea empieza por lo escrito, con faltas toleradas) → libro solo (tarjeta «Abrir Juan») → texto. Las citas admiten prefijos de ≥2 letras (`jua 3`, `ecle 3`; si es ambiguo se elige por `BOOK_PREFIX_PRIORITY` y salen cápsulas con las alternativas), relleno (`evangelio de san juan 3`, `carta a los romanos 8`), ordinales (`primera de juan 4`, `1ª`, `1.ª`) y faltas (`genisis 1`). Mientras se escribe hay sugerencias (combobox ARIA: flechas, Intro, Esc) con la cita entendida, libros, oraciones/novenas y recientes (`bc.search.recent`, máx. 10, con «Borrar»). Sin resultados exactos la Biblia pasa sola a «Aproximada» y se ofrece «¿Quisiste decir…?» con el vocabulario del índice. En «Todo» las secciones se ordenan por fuerza de coincidencia. `GoToBox` usa el mismo resolvedor (un libro solo abre su capítulo 1).

5. **Santos.** En «Todo» aparece el grupo «Santos» (hasta 4 fichas y «Explorar») tras oraciones y novenas, y el combobox sugiere hasta 2 santos (`kind: 'saint'`). El enlace es `/santo/?id=<id>&from=/buscar/`. Busca por nombre, nombre completo, patronazgo («patrono de los farmacéuticos» → san Juan Leonardi), orden y resumen, sin tildes; los tratamientos «san/santa» exigen palabra entera. La coincidencia directa va primero («san josé» → San José y después San José de Calasanz). Los santos no alteran el resolvedor: «san judas» sigue llevando a su novena y «san josé» a su consagración; las advocaciones marianas y los misterios aparecen con su propio rótulo. Con una cita bíblica no se buscan santos.

## Módulos

| Archivo | Papel |
| --- | --- |
| `packages/shared/src/reference.ts` | `parseReferences` / `tryParseReferences` (lista), `parseReference` (la primera), `formatReference`. Con pruebas en `reference.test.ts`. |
| `packages/shared/src/canon.ts` | `resolveBookLoose` (exacto → prefijo → falta), `compactBookName`, `editDistance`, `BOOK_PREFIX_PRIORITY`. `resolveBook` sigue siendo estricto. |
| `lib/search/resolve.ts` | `resolveQuery`, `resolveGoTo`, `suggest`, recientes. `reference.ts` añade `parseReferencesDetailed` y `detectBook`. |
| `lib/prayers/search.ts` | Oraciones: palabras juntas, faltas, primera línea y `lead` (candidato a mejor resultado). |
| `lib/search/saints.ts` | `searchSaints`: grupo «Santos» (nombre > nombre completo > patronazgos > orden > resumen, sin tildes; relleno como «patrono de los» se ignora). Reutiliza `saintTextScore` de `lib/saints/explore.ts`. Las fichas `aliasOf` llevan a la principal. |
| `components/search/` | `SearchCombobox`, `QuickResults` (mejor resultado, «Abrir libro», aviso de cita adivinada). |
| `lib/search/query.ts` | `parseQuery` (palabras y frases entre comillas), `variantsOf` (singular/plural). |
| `lib/search/groups.ts` | Grupos de libros para el filtro. |
| `lib/search/text.ts` | Normalización, rangos de resaltado, `snippetFor`. |
| `lib/search/engine.ts` | Índice MiniSearch por paquete y `searchBible` (modos, filtros, recuentos, orden, paginación). |
| `lib/search/passages.ts` | `lookupPassages`: texto de las referencias en cada versión. |
| `components/search/SearchBible.tsx` | Lista de pasajes y botones Copiar/Compartir (usan `buildQuote` y las opciones de cita del lector). |

Parámetros de la URL: `q` consulta, `m` modo (`any`, `exact`, `fuzzy`; ausente = todas), `v` versiones, `t` testamento, `g` grupo, `b` libro, `o=rel` relevancia, `sv=0` sin singular/plural, `p` página, `s` ámbito (`docs`, `oraciones`).

## Rendimiento y sin conexión

Ya existía un índice invertido (MiniSearch) por versión: se construye una vez al instalar el paquete (en un Web Worker), se guarda serializado en la tabla `searchIndexes` (la base no cambia: sigue en la versión 4) y se mantiene en memoria. Se reutiliza tal cual; no se duplica en Cache Storage. Los textos solo se leen de IndexedDB para la página mostrada (y para comprobar frases).

Medido (Node + fake-indexeddb, Biblia BLL completa, 35 379 versículos): instalar y construir el índice ≈ 0,6 s; cargar el índice guardado ≈ 1,4 s (una vez por sesión y versión); cada búsqueda, 2–11 ms (por ejemplo «amor»: 485 resultados en 11 ms; «amor paz» en modo cualquiera: 899 resultados en 7 ms).

## Pruebas

`packages/shared/src/reference.test.ts` (referencias), `lib/search/search.test.ts` (consulta, modos, filtros, grupos, recuentos, orden, paginación y pasajes), `lib/search/acceptance.test.ts` (~95 consultas → primer resultado esperado, con el devocionario y el santoral reales; incluye «san josé», «santa mónica», «patrono de los farmacéuticos» y tildes ausentes), `lib/prayers/search.test.ts`, `lib/search/text.test.ts` y `lib/integration.test.ts`.

## Límites

- Los recuentos por libro suman todas las versiones elegidas (un versículo aparece una vez por versión).
- El singular/plural es una regla simple, no un lematizador; la búsqueda aproximada cubre el resto.
- Una referencia a un libro sin capítulo («Génesis») se trata como búsqueda de palabras.
