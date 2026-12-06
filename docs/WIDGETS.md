# Widgets de pantalla de inicio (Android)

Cuatro widgets, todos en `apps/mobile/android/app/src/main/java/io/github/yeisenk/lux/`. La web calcula los datos del día y los deja al plugin `LuxWidget`; el widget solo los pinta (también sin abrir la app, con respaldo incluido en el APK).

| Widget | Proveedor | Layout | Datos (SharedPreferences `lux_widget`) | Qué abre al tocar |
|---|---|---|---|---|
| Versículo del día | `VerseWidgetProvider` | `widget_versiculo` | `today` (o `res/raw/versiculos_dia.json`) | texto: el versículo en el lector; cabecera: `/hoy/` |
| Santo del día | `SaintWidgetProvider` | `widget_santo` | `saint` | texto e imagen: `/santo/?id=…`; cabecera: `/calendario/` |
| Evangelio del día | `GospelWidgetProvider` | `widget_evangelio` | `gospel` | texto: `/hoy/` (o la ruta guardada); cabecera: `/hoy/` |
| Rosario de hoy | `RosaryWidgetProvider` | `widget_rosario` | `rosary` | todo y botón «Rezar»: `/rosario/` |

Los tres últimos heredan de `DailyWidgetProvider` (modelo `Model`, repintado diario a las 4:00, día de oración). Los nombres de clase y las claves/JSON de SharedPreferences no han cambiado: los widgets ya colocados siguen funcionando. Las rutas que abren las valida `widgetLinkPath` (`apps/web/src/lib/native/widget.ts`).

## Diseño

- **Esquinas**: `@dimen/lux_widget_radius` (`values/widget_dimens.xml`, 20 dp) y, desde Android 12, `@android:dimen/system_app_widget_background_radius` (`values-v31`). Igual con `lux_widget_inner_radius`.
- **Márgenes**: 16 dp de relleno interior (guías de Android 12+; el lanzador añade los 8 dp exteriores).
- **Jerarquía**: etiqueta en mayúsculas espaciadas (10 sp, `letterSpacing` 0,14, `sans-serif-medium`) con la estrella de Lux; título en serif (17–19 sp); cuerpo en sans (13 sp) o serif (Evangelio y versículo, donde el texto es lo principal).
- **Fondos**: cada estilo tiene un degradado diagonal sutil con borde fino (`drawable/widget_bg_<estilo>.xml`).
- **Estilos** (`WidgetStyle.java`, ids compartidos con `WIDGET_STYLES` de `widget.ts`): `negro` (por defecto), `noche`, `grafito`, `claro`, `pergamino`, `translucido` y `dinamico`. `dinamico` es Material You: usa los colores del fondo de pantalla (`system_accent1_*`/`system_neutral1_*`) y cambia solo entre claro y oscuro (`values-v31` / `values-night-v31/widget_dynamic.xml`); antes de Android 12 se parece al azul noche. Hoy solo se elige al colocar o reconfigurar el widget (`WidgetConfigActivity`); para ofrecerlo también en Ajustes hay que añadir `'dinamico'` a `WIDGET_STYLES` y a la unión `UserSettings.widgetStyle` (`lib/settings.ts`).
- **Imagen del santo** (`WidgetUi.saintImage`): se lee del APK, se recorta a medida del hueco real (algo desplazada hacia arriba, donde suele estar el rostro), se funde con el fondo por la izquierda con un degradado (el texto nunca se pinta sobre la imagen) y lleva las esquinas del widget. No se muestra en anchos compactos.
- **Estado cargando**: si la web aún no dejó el santo o el Evangelio de hoy, se pinta un esqueleto (barras redondeadas en el color atenuado del estilo y «Abre Lux para cargar el contenido de hoy.») en vez de un texto de relleno. El versículo y el Rosario siempre tienen respaldo propio.
- **Tamaños**: `WidgetUi.size` lee las opciones del widget (`onAppWidgetOptionsChanged` repinta al redimensionar). Menos de 170 dp de ancho es «compacto» (2 celdas: sin imagen, letra menor, sin sugerencia); a partir de 190 dp de alto se muestran más líneas. El número de líneas y, en el versículo, el tamaño de letra se calculan para que el texto quepa en el hueco (`WidgetUi.lines`, `verseFit`, con la escala de fuente del sistema). El selector admite de 2×1 hasta el tamaño máximo (`minResizeWidth` 110 dp).
- **Selector de widgets**: `description`, `previewLayout` (Android 12+, `layout/widget_preview_*.xml` con contenido de muestra real) y `previewImage` (`drawable-nodpi/widget_preview_*.png`, el resto de versiones). `initialLayout` es el propio layout, que arranca en estado «esqueleto» hasta el primer pintado.
- **Accesibilidad**: la descripción del widget entero resume etiqueta, título y cuerpo; la cabecera y el botón tienen la suya; la imagen es decorativa.

## Cómo probar

`DailyWidgetProvider.build(...)` y `VerseWidgetProvider.build(...)` devuelven los `RemoteViews` para un tamaño, estilo y datos dados sin necesitar un widget colocado, de modo que se pueden aplicar en una actividad de depuración (`rv.apply(context, parent)`) y capturar en un emulador, sin tocar el teléfono. Compilación: `pnpm --filter @bc/shared build && pnpm --filter @bc/mobile build:android`.

## Límites conocidos

- Las vistas previas del selector (`previewImage`) son capturas generadas, no se regeneran solas: si cambia el diseño hay que rehacerlas.
- El tamaño real que informa el lanzador (One UI incluido) puede diferir unos dp del de la celda; por eso la imagen del santo se recorta con `centerCrop` y la letra deja holgura.
- Color litúrgico del día: no se usa (los datos del widget no lo llevan); sería un campo nuevo en el JSON de `saint`.
