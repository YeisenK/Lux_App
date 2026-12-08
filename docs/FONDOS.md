# Fondos de pantalla

Sección `/fondos/` (Mi espacio → «Fondos de pantalla»), añadida el 2026-12-06. Cuadros de dominio público de santos, la Virgen, Cristo y la **batalla espiritual** (san Miguel venciendo a Satanás, la Inmaculada que aplasta a la serpiente, la Mujer del Apocalipsis, san Jorge y el dragón), en dos versiones:

- **Celular**: recorte vertical de 1440 × 3120 (cabe sin pérdida en los teléfonos actuales; en pantallas menores el sistema lo reduce).
- **Computadora** (añadida el 2026-12-08): 3840 × 2160 (16:9, 4K), hecha del original y no del recorte vertical. Si la obra es apaisada (≥ 1,5:1), recorte de cobertura alrededor del foco; si es vertical o cuadrada, la **obra entera** ajustada al alto y centrada, sobre la misma obra ampliada, muy desenfocada y oscurecida, con un degradado suave hacia los bordes y una sombra difusa bajo el cuadro. La obra nunca se amplía más de 1,15×.

**En la app** solo se usa la versión de celular (como siempre: descargar, «Poner como fondo», guardar en galería). **En la web** se abre por defecto la de computadora (cuadrícula 16:9, visor con la imagen entera) con un selector «Computadora / Celular»; el botón principal («Descargar para computadora (3840 × 2160 · X MB)» o «Descargar para celular…») descarga el archivo `Lux - <título>.jpg` al equipo, sin guardarlo en la caché de la app. La versión de celular se ve dentro de un marco de teléfono (con vista de bloqueo opcional), nunca estirada. Los fondos ya no forman parte de los «Primeros pasos» de Mi espacio.

## No vienen incluidos en la app

Los fondos **no están en el APK ni en `apps/web/public/`** (una prueba lo comprueba). Viven en `content/wallpapers/` del repositorio y se descargan uno a uno, bajo demanda, desde la misma URL que el resto del contenido (`OFFICIAL_CATALOG_URL` → `https://raw.githubusercontent.com/YeisenK/Lux_App/main/content/wallpapers/`). **Hasta que se haga push a `main`, la app no los ve.**

| Archivo | Qué es |
|---|---|
| `content/wallpapers/wallpapers.json` | Catálogo: categorías y, por fondo, `id`, `category`, `title`, `artist`, `year`, `license`, `sourceUrl` (Commons), `file`, `thumb`, `width`, `height`, `bytes`, `sha256` y `desktop: { file, thumb, width, height, bytes, sha256 }`. El campo `desktop` es opcional para la app (`desktopOf()` lo valida; versiones anteriores lo ignoran y, si falta, la web muestra solo la de celular). |
| `content/wallpapers/<id>.jpg` | Fondo 1440 × 3120, JPEG (mozjpeg, calidad 86, 4:4:4), ~0,6-1 MB. |
| `content/wallpapers/thumbs/<id>.webp` | Miniatura 360 × 780 para la cuadrícula (~30 KB). |
| `content/wallpapers/desktop/<id>.jpg` | Versión para computadora 3840 × 2160, JPEG (mozjpeg, calidad 85), ~0,4-1,1 MB (25,8 MB los 45). |
| `content/wallpapers/desktop/thumbs/<id>.webp` | Miniatura 640 × 360 de la versión para computadora (~25 KB). |

## Generación (`tools/wallpapers`)

- `catalog.mjs`: la lista curada (`WALLPAPERS`: id, categoría, archivo de Commons, título/artista/año en español, foco del recorte `[x%, y%]`) y las categorías (`batalla`, `cristo`, `virgen`, `santos`).
- `search.mjs "consulta" …`: busca candidatas en Commons y muestra solo las de dominio público/CC0 con al menos 1440 × 3120.
- `meta.mjs`: comprueba licencia, autor, fecha y tamaño de todo el catálogo (✗ si algo falla). Las fechas y autorías del catálogo se cotejan con estos metadatos.
- `maxUpscale` (opcional, máximo 1,15) en `catalog.mjs`: excepción para obras únicas que se quedan algo por debajo de 3120 px (p. ej. el ícono de santa Marina, 2845 px → ampliación del 9,7 %, imperceptible). Todas las demás se recortan sin ampliar.
- `desktop.mjs`: compone la versión para computadora (ver arriba). Opciones por fondo en `catalog.mjs`: `desktopCrop` `[x, y, ancho, alto]` en % recorta antes el original (retablo del Sagrado Corazón de Batoni, marco con fondo blanco del san Miguel de Vargas, esquina blanca de la Guadalupe); `desktopFocus` y `desktopZoom` para las apaisadas; `desktopShift` (en % del ancho) desplaza la obra.
- `fetch-wallpapers.mjs [id…]`: para cada fondo pide los metadatos, **rechaza** licencias que no sean `Public domain`/`CC0` y originales que no permitan el recorte sin ampliar; descarga la miniatura de Commons justa para ese recorte (o el original), la guarda en `tools/wallpapers/.cache/` (ignorada por git), recorta alrededor del foco, redimensiona con lanczos3 y escribe JPEG, miniatura y catálogo; después, la versión para computadora de los fondos que no la tengan (o de los rehechos), a partir del original de la caché (si no está, lo descarga). Reutiliza lo ya generado; con ids, regenera solo esos. Con `--desktop [id…]` rehace solo la versión para computadora. Espera 5 s entre descargas de `upload.wikimedia.org` y reintenta ante 429/5xx.

```sh
node tools/wallpapers/meta.mjs
node tools/wallpapers/fetch-wallpapers.mjs            # todo lo que falte
node tools/wallpapers/fetch-wallpapers.mjs tiepolo-inmaculada   # rehacer uno (p. ej. tras cambiar el foco)
node tools/wallpapers/fetch-wallpapers.mjs --desktop guadalupe  # rehacer solo su versión para computadora
```

Para añadir un fondo: buscar con `search.mjs`, añadirlo a `catalog.mjs`, comprobar con `meta.mjs`, generar, revisar el recorte (las dos miniaturas) y ajustar `focus`/`desktopCrop` si hace falta. Después, commit y push de `content/wallpapers/`.

## En la app

- `apps/web/src/lib/wallpapers/catalog.ts`: carga del catálogo (se guarda para usarlo sin conexión), descarga con progreso y **verificación sha256**, almacenamiento en **Cache Storage** (`lux-wallpapers-v1`; no usa IndexedDB, así que no cambia la versión de la base de datos), lectura y borrado.
- `apps/web/src/components/wallpapers/WallpapersPage.tsx`: en la web (`!isNativeApp()`), selector «Computadora / Celular», cuadrícula 16:9 y `WebViewer` (descarga directa con `fetchWallpaperFile` + `saveImageToGallery`, sha256 verificado). En la app, cuadrícula con filtros por categoría y «Descargados»; visor a pantalla completa con **vista de bloqueo** (hora y fecha superpuestas), descarga, «Poner como fondo» (inicio, bloqueo o los dos), «Guardar en galería» (Imágenes/Lux) y «Eliminar descarga»; espacio usado y «Eliminar todos». Crédito de cada obra con enlace a su procedencia.
- `apps/web/src/lib/native/wallpaper.ts` + `LuxWidgetPlugin.setWallpaper` (Java): `WallpaperManager.setBitmap` con `FLAG_SYSTEM`/`FLAG_LOCK`, en un hilo aparte. Permiso `android.permission.SET_WALLPAPER` en el manifiesto (permiso normal: no muestra diálogo y no afecta a la ficha de seguridad de datos). En la web solo se ofrece guardar la imagen.

## Licencias

Solo obras de dominio público o CC0 (reproducciones fotográficas fieles de obras 2D en dominio público). El recorte vertical y la composición para computadora son de Lux. Ver [SOURCES_AND_LICENSES.md](SOURCES_AND_LICENSES.md#fondos-de-pantalla).
