# Diseño: movimiento

Complementa [DISENO_V3.md](DISENO_V3.md) (paleta y piezas). Esta página recoge el sistema de animación de Lux:
aspecto nativo (One UI / iOS), discreto y rápido.

## Movimiento

Reglas:
- Solo se animan `transform` y `opacity` (nada de reflow continuo: ni `width`, `height`, `top`, `margin`).
- `prefers-reduced-motion: reduce` desactiva todo (`globals.css`, regla final) y `AppShell` no lanza el fundido de ruta.
- Nunca se aplican transiciones globales a `[data-home-card]` ni `[data-lift]`: el arrastre del Inicio
  (`components/home/HomeGrid.tsx`) usa transforms en línea.

### Tokens (una sola fuente)
Variables en `:root` de `app/globals.css`; `tailwind.config.ts` las expone como utilidades (`duration-press`, `ease-spring`…).

| Token | Valor | Uso |
|---|---|---|
| `--dur-press` | 140 ms | respuesta al pulsar |
| `--dur-fast` | 180 ms | fundidos, fondo de modal |
| `--dur-base` | 260 ms | pop de modal, indicador de pestañas |
| `--dur-slow` | 380 ms | aparición de contenido (`enter`) |
| `--dur-sheet` | 420 ms | hojas inferiores |
| `--ease-out` | `cubic-bezier(.22,1,.36,1)` | desaceleración suave tipo iOS |
| `--ease-in-out` | `cubic-bezier(.65,0,.35,1)` | brillo del esqueleto |
| `--ease-spring` | `cubic-bezier(.32,1.08,.48,1)` | resorte leve (rebote ~4 %): hojas, pop, pestañas |

### Utilidades
- `.tap` / `.press` (y `.btn`): al pulsar, escala 0,97 y opacidad 0,82 en 140 ms. `.tap-soft` para superficies grandes (0,99).
- `.animate-enter` (+ `--enter-delay`): aparición con opacidad y 8 px de subida.
- `.stagger`: sus hijos directos aparecen en cascada (45 ms entre cada uno, máx. 8 pasos), **solo la primera visita**
  a la ruta en la sesión: `AppShell` pone `data-first-visit` en `<main>`. Sin ese atributo no anima. CLS 0 (solo opacity/transform).
- `.skeleton` / `.skeleton-text` y los componentes `Skeleton`, `SkeletonList` y `Loading` (esqueleto con brillo y texto solo para lectores de pantalla).
- Clases de Tailwind existentes retocadas: `animate-fade-in`, `animate-pop-in`, `animate-rise-in`, `animate-slide-up`.
- `.sheet-spring`: relleno bajo la hoja inferior para que el rebote del resorte no deje ver el fondo (lo usa `Modal`).
- `.tab-indicator`: transición del indicador deslizante de la barra inferior (`AppShell`).

### Transición entre pantallas
`AppShell` anima solo `<main>` (Web Animations API, solo `transform` y `opacity`); la barra inferior y el menú lateral no se
mueven. La lógica vive en `lib/motion/useRouteTransition.ts` (hook), `lib/motion/routes.ts` (profundidad y dirección),
`lib/motion/scroll.ts` y `components/motion/EdgeSwipeBack.tsx`.
- **Dirección.** Cada ruta tiene una profundidad (`routeDepth`): 0 = raíz de pestaña (`/`, `/orar/`, `/leer/`, `/descubrir/`, `/mas/`),
  1 = lista o pantalla secundaria, 2 = detalle (`/oracion/`, `/novena/`, `/santo/`, `/documento/`…; la tabla está en `routes.ts`).
  Más profundo = la anterior se va rápido (120 ms, −24 px y opacidad a 0) y la nueva entra desde la derecha (24 px + opacidad, `--dur-slow`) con 90 ms de retraso, para que nunca se lean dos textos a la vez.
  Menos profundo, o `popstate` (atrás del navegador, «Volver» con historial, gesto), = al revés. Cambio de pestaña de la barra inferior
  (otro destino y la nueva es raíz) = fundido cruzado de `--dur-fast`.
- **Pantalla anterior.** Next desmonta la ruta vieja al instante, así que se «congela» con un clon del DOM de `<main>` tomado justo antes
  de navegar (clic en enlace interno, botón «Volver», `popstate`); se coloca fijo y opaco justo encima, con el scroll que tenía, oculto hasta decodificar sus imágenes (que se fuerzan visibles: sin `data-art-img`), y se anima hasta retirarlo. Si no hay navegación en 1,5 s o hay scroll, se retira.
  Los botones que navegan por código (sin enlace) no tienen clon: solo anima la entrada.
- **Carga en frío y `prefers-reduced-motion`**: sin animación. El foco pasa al `h1` de la pantalla nueva (`tabindex=-1`, `preventScroll`);
  si el título llega tras cargar datos se espera hasta 800 ms.
- **Restaurar scroll** (`scroll.ts`): `history.scrollRestoration = 'manual'`; el scroll se guarda (con 150 ms de retardo) en `sessionStorage`
  (`bc.scroll.v1`) por ruta + query, y se restaura solo al volver (`popstate`) a las listas de `restoresScroll` (Galería, Novenas, Descubrir,
  Buscar, Oraciones, Guardados…). Si el contenido aún no es lo bastante alto, reintenta cuadro a cuadro hasta 700 ms; un gesto del usuario lo cancela.
- **Gesto atrás** (`EdgeSwipeBack`): deslizar desde los primeros 20 px del borde izquierdo mueve `<main>` con el dedo; al soltar pasado el 35 % del
  ancho o rápido, `history.back()` (la pantalla nueva solo hace un fundido corto); si no, vuelve con un ease-out. Solo en web: se desactiva con
  Capacitor (`window.Capacitor.isNativePlatform()`), en raíces de pestaña y con una hoja abierta.
- Se descartó la View Transitions API: en el App Router de Next no hay gancho de ruta estable (habría que interceptar enlaces y el retroceso) y
  congela la pantalla mientras carga la ruta.

### Hojas y modales
`Modal` sigue montado durante la salida: la hoja baja (`translateY(100%)`, `--dur-base`) y el fondo se funde; en escritorio el diálogo se encoge y se funde
(`--dur-fast`). Mientras se cierra conserva el título y el contenido que tenía abierto (los padres suelen vaciarlos al cerrar). Con `prefers-reduced-motion` se desmonta de golpe.
- **Asa** visible arriba de las hojas (solo móvil, `data-sheet-handle`).
- **Arrastre para cerrar** (solo móvil): eventos táctiles (hay que poder bloquear el scroll nativo) y de puntero para ratón. Solo arrastra si se toma desde el asa
  o la cabecera, o desde el contenido cuando su scroll está arriba del todo; el scroll interno no se rompe. La hoja sigue al dedo con resistencia (85 %), el fondo se
  aclara en proporción. Al soltar: más del 30 % de su alto o velocidad > 0,55 px/ms = cierra desde donde está; si no, vuelve con `--ease-spring` en `--dur-slow`.

### Elemento compartido (tarjeta a cabecera)
`lib/motion/shared.ts`, sin View Transitions. `ArtCard` guarda al tocar el rect de su imagen y su URL (`markShared`) y deja una capa fija con esa imagen en su sitio, flotando sobre el esqueleto mientras carga la ruta (si pasan ~800 ms sin destino, se funde). `ArtHeader` (al montar, con la misma imagen y en
menos de 800 ms) llama a `flyShared`: crea una capa fija con la imagen del tamaño del destino y la anima con `transform` (traslación + escala uniforme) y un
`clip-path` que recorta al rect de origen, de modo que la imagen no se deforma (única excepción a «solo transform/opacity»: un recorte de una sola capa pequeña, sin reflow). Dura `--dur-slow` con
`--ease-out`; el texto de la cabecera espera (opacidad 0) y se muestra con un fundido al aterrizar, y la capa se retira con un fundido de `--dur-press` sobre la cabecera real.
Mientras hay un vuelo, la transición de ruta de `<main>` es un fundido (sin deslizamiento). La galería abre una hoja, no una pantalla, así que no usa este mecanismo.
Si la imagen no coincide, pasan ~800 ms o hay `prefers-reduced-motion`, no se hace nada.

### Barra inferior
El icono activo se rellena (`fill` al 16 %), refuerza el trazo (2,1) y hace un pulso `scale(.92 → 1,1)` con `--ease-spring` al activarse (`.tab-icon-on`); la etiqueta pasa a
seminegrita con transición de color. El indicador deslizante (`.tab-indicator`) se mantiene.

### Límites
- El clon de la pantalla anterior es una copia estática del DOM: no se actualiza si la pantalla cambiaba durante la transición (≤ 380 ms).
- La cascada solo cubre los hijos directos de `.stagger`; los elementos que llegan tras cargar datos animan mientras la pantalla siga en su primera visita.

# Diseño: estilo (Lux 0.8, agente D)

Objetivo: una sola apariencia tipo app nativa (One UI / iOS), sin cambiar funciones.

## Tokens
- **Radios** (`tailwind.config.ts`, `borderRadius`): `sm` 8 px (etiquetas, insignias), `md` y `lg` 14 px (tarjetas, listas, botones, campos: la misma curva en todas partes), `xl` 18 px, `2xl` 22 px (buscadores, piezas protagonistas). Se usan las clases normales (`rounded-md`, `rounded-lg`…): no hay valores sueltos.
- **Sombras**: `shadow-card` y `shadow-lift` leen `--shadow-card` / `--shadow-lift` de `globals.css`. Solo existen en los temas claro y sepia (sombra suave, doble capa); en los oscuros valen `none` (el borde `line` ya separa las superficies). `.card`, `.card-soft`, `ListGroup`, `HeroCard`, `ArtCard` y `SettingsSection` las llevan.
- **Espaciado**: escala de 4 px con tres ritmos fijos: 24 px bajo la cabecera (`ScreenHeader`, `mb-6`), 32 px entre secciones (`Section`, `mb-8`) y 12 px entre tarjetas contiguas (`gap-3`).
- **Áreas táctiles**: mínimo 44 px (`Chip` pasó de 40 a 44; botones `.btn` 44, primarios 48; filas 56).
- **Contraste**: texto secundario `muted` ≥ 4,5:1 sobre `bg` y `surface` en todos los temas; el chevron decorativo es el único texto al 70 %.

## Tipografía (escala cerrada)
Seis niveles. Los tamaños viven en `tailwind.config.ts` (`text-page`, `text-section`, `text-card`, `text-body`, `text-meta`, `text-prayer`) y las clases en `globals.css` los emparejan con la familia:
| Clase | Uso | Medida |
|---|---|---|
| `.h-page` | título de pantalla (serif semibold; `PageHeader`, `ArtHeader` y pantallas de «terminado») | 2 rem |
| `.h-section` | título de sección (serif; `Section`, bloques de Ajustes y de Hoy) | 1,25 rem |
| `.h-card` | título de tarjeta (serif) | 1,06 rem |
| `.t-body` | cuerpo | 16 px |
| `.t-meta` / `.eyebrow` | metadatos, antetítulos | 13 / 12 px, `muted` |
| `.prayer-text` (`.t-prayer`) | texto de oración (serif) | 1,125 rem, interlineado 1,75, `text-wrap: pretty` |
Todos los títulos de pantalla usan la misma familia (serif). Cifras tabulares: clase `.num` (o `tabular-nums`) en contadores; las barras de progreso, `role="timer"` y `<time>` ya las llevan por regla global.

## Tabs (`ui/Tabs.tsx`)
Única pieza de pestañas, filtros y selectores de modo. Props: `value`, `options` (`{ value, label, ariaLabel? }`), `onChange`, `label` (nombre accesible del grupo), `variant`, `semantics`, `fill`, `bleed`.
- `variant="segmented"`: elegir un modo. Fondo hundido y píldora que se desliza bajo la opción activa. `Segmented` es un envoltorio de esta variante.
- `variant="underline"`: secciones y filtros de una pantalla. Línea que se desliza bajo la opción activa.
- `semantics="tabs"` (por defecto, cambia el contenido): `role="tablist"`/`tab`, `aria-selected`, flechas del teclado. `semantics="filter"` (filtra lo que ya se ve, o es un ajuste): `role="group"` + `aria-pressed`. Las pruebas e2e dependen de estos nombres: no cambiar roles sin actualizarlas.
- Si no caben, la fila se desplaza con difuminado en los bordes y la opción activa se centra. `bleed` la lleva al borde de la pantalla (compensa el relleno de `main`).
- El indicador solo usa `transform` (la píldora fija su ancho sin animarlo), se mide con `ResizeObserver`, no se anima en la primera pintura ni al redimensionar y se detiene con `prefers-reduced-motion`.
- `Chip` queda solo para botones de alternancia (cápsula): «Lección leída», favoritos, respuestas de un ejercicio. Nada de pestañas hechas a mano con `aria-pressed`.

## PageHeader (`ui/PageHeader.tsx`)
Cabecera única de toda pantalla (`ScreenHeader` es un alias). Título `.h-page`, antetítulo, subtítulo, acciones a la derecha y `BackButton` uniforme (flecha + «Volver», 44 px; `back={true}` usa el historial, una ruta la enlaza).
- Al hacer scroll, cuando el título grande sale de la pantalla aparece una barra compacta fija (título, fondo translúcido con desenfoque y filete inferior), respetando `--sat`. Se detecta con un `IntersectionObserver` sobre un centinela, sin escuchar el scroll. La barra es decorativa (`aria-hidden`, sin controles): el atrás y las acciones son los de la cabecera grande.
- `ArtHeader` usa el mismo `BackButton`, `.h-page` y la barra (`useCompactBar`). `compactTitle` fija el texto de la barra si el título es un nodo (por ejemplo un esqueleto); `titleTestId` pone `data-testid` al `h1`.
- Excepciones: «Mi espacio» mantiene su título dentro de la tarjeta de resumen (con `.h-page`), sin barra compacta; los lectores a pantalla completa (Biblia, libros, PDF, reproductores de oración) tienen su propia barra.

## Esqueletos de carga
Regla: ninguna pantalla muestra «Cargando…» como texto; el texto va en `sr-only` dentro de un `role="status"`. El esqueleto reproduce las medidas reales (cabecera, tarjeta, fila de 56 px) para que el contenido no salte (CLS ≈ 0).
- Piezas: `Skeleton`, `SkeletonLines`, `SkeletonList`, `SkeletonHeader`, `SkeletonHero` (16:10), `SkeletonCards` (4:5, dos columnas), `SkeletonRail`, `SkeletonCalendar`, `SkeletonReader`.
- `Loading` las compone con `variant` (`list`, `cards`, `hero`, `article`, `calendar`, `reader`) y las opciones `header`, `back`, `search`, `rows`.
- Cada `page.tsx` usa `<Suspense fallback={<Loading … />}>` con la forma de su pantalla; el componente, mientras carga datos, devuelve el mismo `Loading` con `header`, para que no haya salto entre ambos.
- Biblioteca (`TextView`, `PdfView`): `ReaderSkeleton`, teñido con la paleta de lectura elegida.
- `.skeleton` está en `@layer components` para que `rounded-*` y `h-*` de Tailwind lo ajusten.
- Con `prefers-reduced-motion` el brillo se detiene (regla global).

## Descubrir
Una sola fila de `Tabs` subrayadas (categorías). El buscador es global: no pregunta dónde buscar y `/buscar/` reparte el resultado (Todo · Biblia · Oraciones · Biblioteca). La fecha va en `formatDayMonth`. Todas las tarjetas de «Para rezar y prepararte» llevan arte propio (`practice:*`).

## Arte legible, imágenes con aparición suave y casillas de pasos

- **`ArtImage`** (`components/ui/ArtImage.tsx`): toda imagen de arte (tarjetas, portadas, galería, fondos) se pinta con ella. Reserva su hueco
  con el contenedor (`aspect-*`, CLS 0), muestra de fondo el color dominante o la miniatura desenfocada si se pasan (`color`, `thumb`) y, al
  cargar, funde con opacity 0→1 y desenfoque 10 px→0 en 400 ms (`.art-img[data-art-img]` en `globals.css`; solo `opacity` y `filter`).
  Las imágenes ya en caché o vistas en la sesión no animan; con `prefers-reduced-motion` aparecen de golpe. `loading="lazy"` y `decoding="async"` por defecto.
- **Degradado de lectura** (`components/ui/ArtScrim.tsx`): scrim de seis paradas, más denso abajo (0,88 → 0), bajo todo texto sobre arte, más
  `ART_TEXT_SHADOW` (sombra de texto muy sutil). En `ArtCard` el título de tarjeta admite hasta 3 líneas (2 en tarjetas grandes) con `text-balance`;
  el subtítulo, hasta 2. No repetir en el subtítulo lo que ya dice el título (p. ej. el nombre de la fiesta en las novenas). Las etiquetas
  («Hoy, sin celebración litúrgica») son una píldora oscura con borde fino y desenfoque, truncada a una línea.
- **`StepCheck`** (`components/ui/StepCheck.tsx`): casilla circular para listas de pasos (Primeros pasos de Mi espacio). Vacía si pendiente; hecha, con
  relleno y un check que se dibuja con `stroke-dashoffset` (`.step-check`). Los hechos van al final con el texto atenuado y un tachado suave. No se usan
  números en círculos ni contadores con aspecto de insignia de aviso.
- **Iconos**: base de 24 px, trazo 1,75 y extremos redondeados (`Icons.tsx`, `icons/Sacred.tsx`). Las filas de lista usan un único `RowChevron`
  (20 px, `text-muted/70`). El botón de reproducir de la oración y `TextSizeControl` (A−/A+) comparten forma: píldora/círculo de 48 px sobre `bg-sunken`.

## Microinteracciones

Fase 3 del plan 0.9. Todo vive en `components/ui` (se reexporta desde `ui/index.tsx`) y en `app/globals.css` (bloque «Microinteracciones»). Solo se animan `transform`, `opacity` y `stroke-dashoffset`; con `prefers-reduced-motion` la regla global deja las transiciones en 0,01 ms y se ve el estado final sin movimiento.

- **Interruptores, casillas y radios** (`ui/Switch.tsx`: `Switch`, `Checkbox`, `Radio`). Son `<input>` nativos con el dibujo encima. `Switch` lleva `role="switch"` y `aria-checked`; la bola se desliza con `--ease-spring` y se estira (`scaleX` 1,18) mientras se pulsa; la pista cambia de color con transición. En `Checkbox` el check se dibuja con `stroke-dashoffset`; en `Radio` el punto se rellena con un escalado. `Toggle` (filas de Ajustes) usa `Switch`. No uses `<input type="checkbox">` a mano.
- **Favorita** (`ui/FavoriteButton.tsx`): único botón de corazón de la app (`variant="icon"` para cabeceras, `variant="button"` con texto). Contorno + capa de relleno (opacity), latido y, al marcar, un anillo y seis partículas. Solo anima al pasar de no marcada a marcada tras el primer pintado. Conserva `aria-pressed` y el nombre accesible.
- **Marcador, descarga, copiar** (`ui/ActionIcons.tsx`): `BookmarkIcon` (cae y se rellena), `DownloadRing` (anillo SVG con progreso real o girando; con `done` se cierra y dibuja un check) y `CopyCheck` (el texto o icono se cambia un instante por un check). `DownloadRing` se usa en Contenido, Biblioteca y Fondos.
- **Cifras que ruedan** (`ui/RollingNumber.tsx`): cada dígito es una columna 0 a 9 que se desplaza en vertical, con cifras tabulares y texto accesible `sr-only`. Rueda desde 0 la primera vez que entra en pantalla (IntersectionObserver) y después solo cuando cambia el valor. Úsalo para contadores (Mi espacio, novenas, `N % del Rosario`, recuentos de resultados). `lib/espacio/useCountUp.ts` queda como utilidad sin uso en pantallas.
- **Parallax** (`ui/Parallax.tsx`, dentro de `ArtHeader`): la imagen se desplaza a 0,4× del scroll (máx. 140 px) y escala al estirar arriba. Con `animation-timeline: scroll()` lo hace CSS en el compositor; si no existe, un listener pasivo con `requestAnimationFrame`. No duplica la barra compacta de `PageHeader`.
- **Avisos** (`lib/toast.ts` + `ui/Toaster.tsx`, montado una vez en `app/layout.tsx`). Una sola API: `toast('Texto', { action: { label: 'Deshacer', onClick } })` y `toastError('Texto')`. Entran desde abajo por encima de la barra inferior y de la zona segura (suben si hay barra de selección de versículos), máximo 3 apilados (los de atrás, con escala y desplazamiento), se descartan deslizando hacia un lado, se van solos a los 3 s (5 s con acción; se pausan al tocarlos) y se anuncian con `aria-live="polite"`. Ya no hay avisos sueltos con `role="status"` para confirmar acciones (favoritas, copiar, marcador, instalación, cita).
- **Vibración** (`lib/native/haptics.ts`): mapa semántico `hapticFor(intención)` sobre los tipos nativos existentes: `light` (longPress), `select` (tick), `success` (confirm), `warning` (remove) y `limit` (dragStart). Aplicado a `Tabs` (tick al cambiar de opción), interruptores, casillas y radios, favorita (confirmar al marcar, ligera al quitar), marcador, descarga terminada y errores (`toastError` vibra con `warning`). Regla: solo ante una acción directa del dedo; nunca en scroll, en cada render ni en bucle.

## Pantallas de oración

Fase 4 del plan 0.9: ritmo lento y recogido. Solo `transform`, `opacity` y `stroke-dashoffset`; con `prefers-reduced-motion` no hay animación.

- **Modo oración** (`lib/motion/focusMode.ts`, `useReadingFocus`). Al leer, `<html>` recibe `data-focus-mode`; `globals.css` desliza la barra inferior (`nav[data-bottom-bar]` de `AppShell`, `translateY(100%)`, `--dur-slow`) y atenúa el contenido de la barra compacta (`[data-top-bar]` de `PageHeader`, opacidad 0,3; el fondo se mantiene para que no se transparente el texto). Entra al bajar con el texto de la oración (`.prayer-text`) a media pantalla o tras 160 px de scroll hacia abajo; sale al subir 24 px, al tocar fuera del texto (`.prayer-text`, `[data-focus-keep]`), al enfocar un campo o al llegar al final. Tras salir hay que volver a bajar. Se activa con `<PrayerScreen focus>` (oración, novena, Horas, rutina y entradas de Examen, Adoración, Vía crucis/lucis); los reproductores a pantalla completa (Rosario, Horas, guiados) tapan las barras y no lo necesitan. Con «reducir movimiento» las reglas CSS no existen: las barras no se ocultan.
- **Rosario** (`RosaryBeads`, `RosaryPlayer`). En la vista completa el lazo gira (`decadeTurn`, `lib/rosary/beads.ts`) 600 ms con `--ease-out` para dejar la decena actual arriba; el colgante (crucifijo) acompaña a la medalla pero se contragira sobre su anclaje y siempre cuelga derecho. La vista de decena no gira. Al terminar la décima Ave María, `bead-sweep` recorre las diez cuentas (40 ms entre cuentas, `SWEEP_STEP_MS`) con `hapticFor('success')`. Funciona con los 8 modelos (`lib/rosary/looks.ts`): el brillo usa el color del metal del modelo.
- **Oración de las Horas** (`components/hours`). Cabecera con el día litúrgico y flechas de día, `Tabs` underline con la hora, botón principal «Rezar …» y los ajustes (idioma, invitatorio, salmodia complementaria) en una `Modal` que abre el botón de la cabecera. En el reproductor la antífona va con filete y etiqueta de acento y cursiva (`Antiphon`), el número del salmo en meta, V./R. con `PrayerText`, la doxología «Gloria al Padre» (fija, es/la) aparte tras cada salmo y cántico, y las partes cambian con `.prayer-step-fwd/back`.
- **Novenas** (`ui/NineDays.tsx`). Progreso de nueve días como rosario pequeño en SVG: hechos en el color del modelo de rosario elegido (acento si no se indica), pendientes tenues y el día actual con halo (`.bead-halo`). Está en la tarjeta «En curso», en la cabecera del día y en la tarjeta principal de la novena. El texto de cada día entra desde la derecha al avanzar y desde la izquierda al volver.
- **Lectura guiada con audio.** Hoy el audio es un clip por oración o paso (`clipKey`, `PrayerAudioButton`) sin tiempos por párrafo, así que no hay resaltado que animar y no se ha inventado uno.

## Pantallas

Fase 5 del plan 0.9. Todas reutilizan las piezas anteriores (`Tabs`, `PageHeader`, `ArtCard`, `StepCheck`, `RollingNumber`…).

- **Tarjeta única.** Todas las tarjetas de Inicio y de Mi espacio comparten `rounded-md` + `border-line` + `shadow-card`. La sombra es fina (doble capa de 1 px y 2/8 px) en claro y sepia, y `none` en los oscuros. No hay sombras escritas a mano. Los esqueletos de `HomeSkeletons.tsx` llevan las mismas clases.
- **Inicio.** Una sola línea encima del saludo: punto del color litúrgico, «Domingo 6 · Adviento» (`data-testid="home-date"`). Ritmo vertical de 24 px bajo la cabecera, 32 px entre bloques y 12 px entre mosaicos pequeños. No hay transiciones sobre `[data-home-card]` ni `[data-lift]`; el modo edición no cambia.
- **Calendario.** Un único indicador por día: el punto del color litúrgico (los blancos llevan un filete interior para verse en fondo claro). Solo las solemnidades llevan un anillo alrededor del punto (`data-solemn`). Hoy tiene fondo de acento al 15 %; el día elegido, anillo de acento. No hay marca de santo en la celda (va en el panel del día). Leyenda breve de tres elementos sobre la rejilla. Al cambiar de mes (botones, gesto de deslizar con puntero o «atrás» del navegador) la rejilla y el título entran deslizando desde el lado hacia el que se avanza, con fundido (`.cal-grid[data-dir]`, `--dur-base`); la primera carga no anima. La rejilla reserva alto para seis semanas (336 px): lo de debajo no salta.
- **Descubrir.** Debajo del buscador, el cuadro del día a sangre (`ArtCard` hero 4:3 con `ArtScrim`; en categorías distintas de «Todo» y «Arte y fondos» no aparece). Los carriles tienen el alto exacto de su esqueleto (`SkeletonRail`, `kind="art" | "cover"`, incluido el `pb-1`). El buscador sigue siendo global.
- **Mi espacio.** Las estadísticas salen de la cabecera y son una fila de tarjetas iguales (`RollingNumber`). Accesos rápidos **sin números ni insignias**. «Primeros pasos» con `StepCheck`. «Mi biblioteca» muestra una estantería: carril de portadas (libros propios y obras de la app) con sombra, apoyadas en una tabla continua (`.shelf-cover`, `.shelf-board`).
- **Ajustes** (`ui/Settings.tsx`). `SettingsGroup` (título pequeño en el color de acento sobre una tarjeta; `flush` para filas con filetes), `SettingsRow` (icono a la izquierda, valor actual a la derecha, control debajo), `MoreInfo` («Más información», un `<details>` de 44 px) para las explicaciones largas, y `ThemePicker`: cuadrícula 3×2 de miniaturas de la app, cada una pintada con los colores de su tema (`.theme-preview[data-theme]` en `globals.css`; «Sistema» parte Negro y Claro por la mitad). `Oración`, `Versículo del día` y `Widgets` usan también `SettingsGroup`. El grupo del tema es `role="group"` con botones `aria-pressed`.

## Temas

Claro y Sepia revisados con contraste calculado (WCAG AA, texto ≥ 4,5:1; los números son sobre `bg`/`surface`/`sunken`):

| Cambio | Antes | Ahora |
|---|---|---|
| Claro `muted` | 6,3 | 6,7 (`90 86 116`) |
| Claro `gold` (texto) | 3,1 (fallaba) | 4,7 (`146 106 30`) |
| Claro `line` | `230 228 240` | `217 214 232` (bordes visibles) |
| Sepia `muted` | 5,2 (4,65 sobre `sunken`) | 5,75 (`104 88 62`) |
| Sepia `gold` | 4,1 (fallaba) | 5,1 (`132 90 20`) |
| Sepia `line` | `218 202 168` | `203 185 148` |
| Sombras `--shadow-card` | doble capa de 16 px | `0 1px 1px` + `0 2px 8px -4px` (más fina) |

- Texto litúrgico (`--lit-text`) ya cumplía AA en ambos (≥ 4,4 sobre `sunken`, ≥ 4,9 sobre `bg`).
- Los bloques de tema también valen para `.theme-preview[data-theme]` (miniaturas de Ajustes): cualquier variable nueva de tema se añade ahí una sola vez.
- Las pantallas de oración y el `ArtHeader` son siempre oscuros (`.theme-prayer`), y su degradado termina en ese fondo oscuro aunque el tema sea claro: el texto blanco de la cabecera exige fondo oscuro.
- Los puntos blancos litúrgicos del calendario y de los mosaicos llevan un filete interior `fg/22 %` para no desaparecer sobre fondo claro.
