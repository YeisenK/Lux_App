# Mi espacio

La pestaña «Mi espacio» (`/mas/`) es un resumen vivo de lo que el usuario tiene, no una lista de ajustes. Todo sale de datos locales (IndexedDB, Cache API); no se inventa nada y no hay red.

## Estructura (`components/espacio/MiEspacio.tsx`)

1. **Cabecera y estadísticas**: racha de oración, días rezados, capítulos leídos, oraciones favoritas, Rosarios rezados, novenas completadas, marcadores, entradas del diario y libros propios. Solo se muestran las mayores que cero (máximo 6 mosaicos); sin datos, un texto invita a empezar.
2. **Continuar**: última lectura (`readingPosition`), novenas en curso y libro propio a medias; vacío: enlace a `/leer/`.
3. **Favoritas**: reutiliza `FavoritePrayers`; vacío: invitación a usar el corazón.
4. **Marcadores y subrayados**: los 3 últimos y recuento de subrayados de libros propios.
5. **Mi diario**: solo título (o tipo de entrada) y fecha de la última entrada; **nunca el texto** (privacidad).
6. **Mis rutinas**, **Descargas** (Biblias, voces, obras, fondos, espacio usado), **Fondos de pantalla** (miniaturas de los descargados, leídos de la Cache API como blobs locales, hasta 8), **Mi biblioteca**.
7. Debajo, agrupados: Mi oración (Rosario, Misa, biblioteca), Explorar (todos los accesos anteriores) y Aplicación (Ajustes, Fuentes, Acerca de).

## Guardados y biblioteca (0.8)

- «Mi biblioteca» (`LibrarySection`) es una sección de Mi espacio: libros propios, obras instaladas e importación; la pantalla completa sigue en `/biblioteca/` (ya no es una pestaña, su destino activo es Mi espacio).
- «Guardados» (`/guardados/`, `components/guardados`) reúne en chips: Favoritas, Marcadores (con historial), Subrayados y notas, Citas, Fondos y Libros propios. `/marcadores/` es un alias. Mapa completo en [NAVEGACION.md](NAVEGACION.md).
- Los fondos descargados se leen con `components/espacio/useWallpapers.ts`.

## Lógica pura

`lib/espacio/summary.ts` (con `summary.test.ts`): `buildStats`, `headline`, `distinctDays`, `distinctChapters`, `diaryPreview`, `latestDiaryEntry`, `summarizeDownloads`, `downloadsLines`, `routineDetail`. Los datos se leen con una sola `useLiveQuery`, de modo que la pantalla se actualiza sola.

## Límites

- «Espacio usado» suma paquetes instalados, fondos y libros propios; no incluye clips de audio ni la caché del navegador.
- Los fondos se leen todos para sumar su tamaño; con muchos puede tardar un instante.
- Sin cambios de esquema de IndexedDB (sigue en v4).

## Diseño y movimiento (pulido)

- Cabecera con degradado derivado del color litúrgico (`--lit`, publicado por `LitColor`), textura de puntos y estrella que deriva despacio.
- Cifras con cuenta ascendente corta (`lib/espacio/useCountUp.ts`; con `prefers-reduced-motion` salen ya en su valor final).
- Tarjeta «Esta semana»: los últimos 7 días con algo rezado según `routineLog` (`weekProgress` en `lib/espacio/summary.ts`). Solo aparece si hay al menos un día rezado.
- «Primeros pasos» muestra «x de 7 completados» con barra de progreso.
- Secciones con aparición escalonada; accesos directos y miniaturas con efecto de pulsación. Todo el CSS propio está en `components/espacio/espacio.css` (clases `esp-*`, solo `transform` y `opacity`), también usado por `VerseCard` y `SmallCards`.
