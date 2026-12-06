# Plan 0.9: diseño y movimiento

Objetivo: que Lux se sienta **hecha a mano y nativa**, con la calma de un breviario y la precisión de una app de sistema.
Todo debe responder al dedo, nada debe saltar, y cada pantalla debe parecer de la misma familia.

Este plan se basa en un recorrido por las pantallas de la 0.8.0 (Inicio, Orar, Biblia, Descubrir, Mi espacio,
oración, Novenas, Horas, Calendario, Ajustes, Galería y Misa) y en el sistema de movimiento de [DISENO.md](DISENO.md).

## Principios (se aplican a todo)

1. **Una pieza para cada cosa.** Hoy hay cuatro estilos de pestañas, tres de cabecera y dos tipografías de título.
   Cada patrón tendrá un único componente en `components/ui`.
2. **El movimiento explica.** Se anima para decir de dónde viene algo y adónde va (una tarjeta que se abre en su
   pantalla, una hoja que baja), nunca de adorno. Solo se animan `transform` y `opacity`, y cada animación tiene su salida.
3. **Calma.** Duraciones cortas (140 a 420 ms), resortes suaves y nada de rebotes llamativos. En la oración el ritmo es más lento.
4. **Cero saltos.** Esqueletos con la forma real, imágenes con su hueco reservado y CLS 0 en todas las pantallas.
5. **Accesible siempre.** Con «reducir movimiento» se ve todo, sin animar. El contraste es AA, los toques son de 44 px y hay foco visible.

## Lo que se ve hoy (diagnóstico)

| Zona | Problema |
|---|---|
| Pestañas | Chips (Descubrir), subrayado (Galería, oración, Horas), segmentado (Ajustes, Buscar) y botones con fondo (Horas): cuatro estilos distintos |
| Títulos de página | Unos en sans («Buen mediodía», «Galería»), otros en serif («Mi espacio»). Horas centra la fecha y el resto alinea a la izquierda |
| Cabeceras | «Volver» con texto en unas pantallas, la flecha sola en otras. El título no se encoge al hacer scroll |
| Primeros pasos (Mi espacio) | Los números 3, 4, 5… en círculo parecen insignias de aviso |
| Oración de las Horas | La pantalla más desordenada: dos filas de pestañas, «Ajustes» pegado al botón y un selector de idioma que parece otra fila de pestañas |
| Arte con texto encima | En «Misterios gloriosos» el texto se lee mal sobre zonas claras del cuadro: falta un degradado de lectura consistente |
| Calendario | Bordes, anillos y puntos a la vez: mucho ruido visual |
| Tarjetas de novena | Títulos cortados («Novena a la Inmaculada…») y subtítulos que repiten información |
| Modales y hojas | Salen sin animación de cierre (se desmontan de golpe) |
| Navegación | Entre pantallas solo hay un fundido. No se nota si vas hacia dentro o hacia atrás, ni hay continuidad entre una tarjeta y la pantalla que abre |
| Imágenes | Aparecen de golpe cuando cargan |

## Fases

### Fase 1: sistema de piezas (base de todo lo demás)
1. **`Tabs`** único con dos variantes: `segmented` (para elegir modo) y `underline` (para secciones), con el indicador
   deslizante animado y desplazamiento horizontal con difuminado en los bordes. Sustituye los cuatro estilos actuales.
2. **`PageHeader`** con título grande que se encoge a la barra superior al hacer scroll (como en One UI/iOS): título
   en serif para todas las pantallas raíz y botón atrás con flecha y gesto, igual en todas.
3. **Escala tipográfica cerrada**: título de página, sección, tarjeta, cuerpo, meta y oración. Un `font-feature-settings`
   para cifras tabulares en contadores y un interlineado de oración revisado.
4. **`ArtCard` con degradado de lectura** inferior (scrim con desenfoque suave) y la tipografía del título ajustada
   para leerse sobre cualquier cuadro. Imagen con fundido y desenfoque al cargar (blur-up desde la miniatura).
5. **Lista de pasos** (Primeros pasos): casillas de verificación en lugar de números, con tachado suave al completar.
6. **Iconografía**: revisar grosor y tamaño (24 px, trazo 1,75) y unificar chevrons y acciones.

Criterio de cierre: `grep` sin estilos de pestaña propios fuera de `ui/Tabs`, y todas las pantallas raíz usan `PageHeader`.

### Fase 2: movimiento de navegación
1. **Transiciones con dirección**: al entrar en un detalle, la pantalla nueva llega desde la derecha (24 px con fundido)
   y la anterior retrocede un poco. Al volver, al revés. Las pestañas inferiores siguen con fundido cruzado.
2. **Continuidad tarjeta → pantalla**: la imagen de una tarjeta (santo, misterio, novena, cuadro) se expande hasta la
   cabecera de su pantalla (elemento compartido con FLIP; sin View Transitions, ver DISENO.md).
3. **Hojas y modales con salida**: cierre animado, arrastre hacia abajo para cerrar con resistencia y fondo que se
   oscurece en proporción al arrastre.
4. **Barra inferior**: icono que se rellena al activarse, con un pequeño pulso, y la etiqueta en negrita con transición.
5. **Gesto atrás**: deslizar desde el borde izquierdo para volver (en la web; en Android ya lo da el sistema).
6. **Restaurar scroll** al volver a una lista, sin saltos.

### Fase 3: microinteracciones
1. **Interruptores, casillas y radios** con movimiento propio (bola con resorte, check que se dibuja).
2. **Botones de acción** (favorita, marcador, descargar) con estados animados: corazón que late, marcador que cae,
   progreso circular de descarga que termina en check.
3. **Contadores** con cifras que ruedan (racha, capítulos, días de novena).
4. **Desplazamiento**: cabeceras de arte con ligero parallax; sombra de la barra superior que solo aparece al hacer scroll.
5. **Avisos (toasts)** que entran desde abajo, se apilan y se pueden descartar con un gesto.
6. **Vibración** coherente: un mapa único (tocar, confirmar, error, límite) aplicado a todos los controles.

### Fase 4: pantallas de oración (ritmo lento y recogido)
1. **Modo oración**: al abrir una oración se atenúa la barra inferior y el texto ocupa el centro. Escribir o desplazarse la devuelve.
2. **Rosario**: transición suave entre decenas (el rosario gira para centrar la decena actual) y un pequeño
   resplandor al completar cada decena.
3. **Oración de las Horas**: rediseño completo de la pantalla con selector de hora en una sola fila, ajustes en una hoja
   y salmos con antífonas bien diferenciadas.
4. **Novenas**: tarjeta con el progreso de los nueve días como un rosario pequeño, y transición entre días ya hecha.
5. **Lectura guiada**: el resaltado del párrafo que suena en el audio avanza con un fundido suave.

### Fase 5: pantallas concretas
1. **Inicio**: ritmo vertical (espacios 8/12/24/32), saludo con fecha y tiempo litúrgico en una línea y tarjetas con sombra más fina.
2. **Calendario**: un único indicador por día (punto de color litúrgico), anillo solo para solemnidades y transición al cambiar de mes.
3. **Descubrir**: cabecera con el cuadro del día a sangre y secciones con carriles de alto fijo.
4. **Mi espacio**: estadísticas en tarjetas más limpias y Primeros pasos con casillas. Biblioteca con portadas en estantería.
5. **Ajustes**: grupos al estilo del sistema, vista previa del tema en vivo y explicaciones plegadas.
6. **Tema claro y Sepia**: revisión completa del contraste y de las sombras (hoy está pensado sobre todo para el oscuro).

### Fase 6: pulido y control de calidad
1. **Capturas de referencia** de cada pantalla en oscuro, claro, móvil y tableta, guardadas en `e2e/visual/`,
   con una prueba de regresión visual en CI (umbral bajo).
2. **Auditoría de movimiento**: grabar cada transición a cámara lenta y revisar que no haya saltos ni parpadeos.
3. **Rendimiento**: 60 fps en un Android de gama media (perfil en Chrome con la CPU limitada a 4×), sin tareas largas
   al navegar y con las imágenes en el tamaño justo.
4. **Accesibilidad**: «reducir movimiento», lector de pantalla en las transiciones (el foco va al título nuevo) y contraste AA.
5. **Actualizar DISENO.md** con las piezas nuevas, para que todo lo que venga después las use.

## Orden y reparto

Con un máximo de 2-3 agentes a la vez:

| Tanda | Agente A | Agente B |
|---|---|---|
| 1 | Fase 1, puntos 1, 2 y 3: Tabs, PageHeader y tipografía, aplicados en toda la app | Fase 1, puntos 4, 5 y 6: ArtCard, pasos e iconos |
| 2 | Fase 2: navegación (transiciones, elemento compartido, hojas) | Fase 3: microinteracciones |
| 3 | Fase 4: pantallas de oración | Fase 5: pantallas concretas |
| 4 | Fase 6, la hago yo: capturas, auditoría, rendimiento y documentación | |

Cada tanda termina con pruebas, capturas antes y después, y un APK para probar en el teléfono.

## Fuera de alcance

- Cambiar la identidad (colores litúrgicos, paleta Negro/Noche, tipografías Inter y Source Serif): se refina, no se reinventa.
- Las animaciones con Lottie o vídeo: todo se hace con CSS y SVG para que la app pese poco y funcione sin conexión.
