# Pantalla de Inicio personalizable

Desde el 2026-12-06 el Inicio se arma con **tarjetas** que el usuario elige, ordena, redimensiona y quita, al estilo de Samsung Health. Puede quedarse con una sola, con todas o con ninguna.

## Uso

- **Entrar en edición**: mantener pulsada (~450 ms) cualquier tarjeta, con el dedo o con el ratón. Vibra brevemente (`navigator.vibrate`; no hay `@capacitor/haptics` en el proyecto). Si el dedo se mueve más de 10 px antes, se cancela (es un desplazamiento). La pulsación larga no abre el enlace de la tarjeta ni el menú contextual/selección de texto.
- **En escritorio** (`(hover: hover) and (pointer: fine)`) hay además un botón **«Editar»** en la cabecera. En el móvil no hay botón. La única excepción móvil: si el Inicio está vacío, un aviso con «Añadir tarjetas».
- **En edición** (sobre el propio Inicio; las tarjetas no son navegables):
  - **Arrastrar** una tarjeta la mueve; las demás se desplazan en vivo y la página se desplaza sola cerca del borde superior/inferior. Con el dedo, para arrastrar hay que mantener ~160 ms antes de mover (un barrido rápido sigue desplazando la página); con ratón se arrastra al instante. Si se mantiene la pulsación que entró en edición y se mueve el dedo, se arrastra esa misma tarjeta.
  - **⊖** (esquina superior izquierda) quita la tarjeta. **Icono de redimensionar** (esquina superior derecha) alterna **grande** (ancho completo) y **pequeña** (media anchura, dos por fila), solo en las tarjetas que lo admiten.
  - Con teclado: foco en una tarjeta y flechas ↑ ↓ ← → la mueven.
  - Barra inferior fija: **Añadir** (hoja con las tarjetas ocultas, ⊕ para añadir al final, y «Restablecer») y **Listo**.
  - **Listo** o el botón atrás de Android salen de la edición.
- **Guardado**: los cambios se guardan **al instante** en los ajustes (no hay «Guardar» ni «Cancelar»); el botón «Restablecer» de la hoja es el modo de deshacer.
- La primera vez, fuera de edición, aparece el texto «Mantén pulsada una tarjeta para personalizar tu Inicio»; se oculta para siempre tras la primera edición (`localStorage` `bc.home.hint.v1`).

## Tarjetas

`large` = ancho completo (el primero de la lista es el tamaño por defecto); `small` = mosaico de media anchura.

| id | Tarjeta | Por defecto | Tamaños |
|---|---|---|---|
| `hoy` | Hoy: celebración y versículo/Evangelio (`TodayCard`) | sí | large |
| `santo` | Santo del día | sí | large, small |
| `companero`, `santo-devocion`, `santo-confirmacion`, `santo-bautismo`, `mis-santos` | Los santos de la persona (`components/saints/CompanionCard.tsx`). Con varios, uno distinto cada día o el que fije (`settings.homeSaints`) | no | large, small |
| `accesos` | Atajos: los que elija la persona (ver [Atajos](#atajos)) | sí | large |
| `temporada` | Tiempo litúrgico | sí | large, small |
| `historia` | Tal día como hoy | sí | large |
| `agenda` | Mi oración de hoy (rutina) | sí | large |
| `favoritas` | Oraciones favoritas (small: la primera, o «Favoritas») | sí | large, small |
| `novenas` | Novenas (small: la novena en curso, o «Novenas») | sí | large, small |
| `rosario` | Rosario de hoy | sí | large, small |
| `biblia` | Biblia (small: continuar leyendo) | sí | large, small |
| `misa` | La Santa Misa | no | large, small |
| `lecturas` | Lecturas de la Misa (`/hoy/`) | no | large, small |
| `horas` | Oración de las Horas: la hora que toca (`suggestHour`) | no | large, small |
| `examen` | Examen de conciencia | no | large, small |
| `diario` | Mi diario | no | large, small |
| `calendario` | Calendario | no | large, small |

La disposición por defecto es la que tenía el Inicio antes de la personalización (todo `large`): a quien no edite no le cambia nada.

## Atajos

Hasta nueve destinos elegidos por la persona, de 27 posibles en seis grupos. La misma lista aparece en la tarjeta «Atajos» de Inicio y, en escritorio, en la barra lateral.

- Por defecto: Rosario, Horas, Novenas, Mis santos, Calendario y Buscar.
- **Editar los atajos** (en la tarjeta o en la barra lateral) abre un diálogo para añadir, quitar, ordenar y restablecer. Se guarda al instante.
- `settings.shortcuts`: `string[]`, o `null` si no se ha cambiado nada. Viaja con los demás ajustes.
- Código: `lib/shortcuts.ts` (catálogo y reglas) y `components/shortcuts/`. Para añadir un destino basta una entrada en el catálogo y su icono en `ShortcutIcon.tsx`.

## Implementación

- `apps/web/src/lib/home/cards.ts`: catálogo `HOME_CARDS` (id, título, descripción, `defaultOn`, `sizes`), `DEFAULT_HOME_LAYOUT`, `resolveHomeLayout` (normaliza a `{id, size}[]`: descarta ids desconocidos o repetidos; tamaño ausente o no admitido → el por defecto), `layoutToSetting` (null si coincide con el defecto), `toggleSize`, `hiddenCards`, `moveCard`. Pruebas en `cards.test.ts`.
- `UserSettings.homeLayout` (`lib/settings.ts`): `{id, size}[]` o el formato antiguo `string[]` (un string = tamaño por defecto); `null` = por defecto (así futuras tarjetas por defecto llegan a quien no personalizó). `[]` es válido. Viaja en la copia de seguridad.
- `components/home/HomeGrid.tsx`: cuadrícula de 2 columnas (`large` = `col-span-2`) y toda la edición. Un manejador de punteros por tarjeta con escuchas en `window`; pulsación larga con temporizador; al armar el arrastre se congela el orden DOM y el visual se controla con `order` de CSS (los nodos no se mueven, así no se pierde el puntero); la tarjeta arrastrada sigue al dedo con `transform` y el índice destino sale de la tarjeta bajo el puntero (`elementsFromPoint`, con un margen de 220 ms entre intercambios); las demás se animan con FLIP; `touchmove` no pasivo evita el desplazamiento mientras se arrastra. En edición el contenido va en un `div inert` con `pointer-events:none`, y el click siguiente a una pulsación larga se bloquea. `registerModal` hace que atrás salga de la edición.
- `components/home/SmallCards.tsx`: mosaicos pequeños (`SmallTile` sobre `ArtCard`) y los que leen datos (santo, temporada, novena, favorita).
- `app/page.tsx` (`NormalHome`): `card(id, size)` devuelve la grande o `small(id)`. **Si `hoy` está oculta, `TodayCard` se monta en `<div hidden>`** (actualiza el widget «Versículo del día»).
- El **modo sencillo** (`SimpleHome`) no usa tarjetas.
- Las tarjetas del Inicio llevan `user-select:none` y `-webkit-touch-callout:none` siempre (para que mantener pulsado no seleccione texto).

## Añadir una tarjeta nueva

1. Añadirla a `HOME_CARDS` (`defaultOn: false` si no debe aparecer sola; `sizes: S` si admite pequeña).
2. Añadir su `case` en `card(id)` (y en `small(id)` si procede) de `app/page.tsx`; actualizar esta tabla.

Los ids son estables: no renombrarlos (un id desconocido se ignora).

## Pruebas manuales hechas (Playwright, 400×860 táctil y 1280×800)

Pulsación larga táctil (CDP) entra en edición sin navegar; cambiar tamaño, arrastrar (ratón) reordena, quitar, añadir, «Listo», y persiste al recargar; botón «Editar» visible solo en escritorio.

## Versículo del día y respuesta háptica (2026-12-06)

- Tarjeta **«Versículo del día»** (`versiculo`, grande o pequeña; oculta por defecto, se añade desde «Añadir»). Muestra siempre el versículo del ciclo temático, aunque la tarjeta «Hoy» enseñe el Evangelio. Datos: `hooks/useDailyVerse.ts`; vista: `components/home/VerseCard.tsx`. El Inicio llama a `useDailyVerse()` siempre, de modo que el widget de Android se actualiza aunque no haya ninguna tarjeta con el versículo (sustituye al antiguo `TodayCard` oculto).
- **Vibración**: `lib/native/haptics.ts` → `LuxWidget.haptic({type})` (Java, `performHapticFeedback` sobre el WebView: la háptica del sistema, sin permiso VIBRATE y respetando el ajuste «Respuesta táctil»). Tipos: `longPress` (entrar en edición), `dragStart` (empezar a arrastrar), `tick` (cada cambio de posición, cambiar tamaño, abrir «Añadir»), `drop` (soltar), `remove` (quitar), `confirm` (añadir, «Listo»). En Android 14+ usa las constantes nuevas (DRAG_START, SEGMENT_TICK, GESTURE_END, TOGGLE_OFF); en versiones anteriores, equivalentes. En la web, `navigator.vibrate`.
- **Aspecto del modo edición**: la tarjeta que se arrastra se eleva (sombra y escala 1,04) y su hueco queda marcado con un contorno discontinuo; botones ⊖ (rojo) y de tamaño con área táctil de 44 px; «Añadir» indica cuántas tarjetas quedan por añadir.
