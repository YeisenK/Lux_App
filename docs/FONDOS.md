# Fondos de pantalla

Sección `/fondos/` (Mi espacio → «Fondos de pantalla»), añadida el 2026-12-06. Cuadros de dominio público de santos, la Virgen, Cristo y la **batalla espiritual** (san Miguel venciendo a Satanás, la Inmaculada que aplasta a la serpiente, la Mujer del Apocalipsis, san Jorge y el dragón), recortados en vertical a **1440 × 3120**, la resolución nativa de los Galaxy S Ultra (S23/S24/S25 Ultra). En pantallas menores el sistema los reduce sin pérdida visible.

## No vienen incluidos en la app

Los fondos **no están en el APK ni en `apps/web/public/`** (una prueba lo comprueba). Viven en `content/wallpapers/` del repositorio y se descargan uno a uno, bajo demanda, desde la misma URL que el resto del contenido (`OFFICIAL_CATALOG_URL` → `https://raw.githubusercontent.com/YeisenK/Lux_App/main/content/wallpapers/`). **Hasta que se haga push a `main`, la app no los ve.**

| Archivo | Qué es |
|---|---|
| `content/wallpapers/wallpapers.json` | Catálogo: categorías y, por fondo, `id`, `category`, `title`, `artist`, `year`, `license`, `sourceUrl` (Commons), `file`, `thumb`, `width`, `height`, `bytes`, `sha256`. |
| `content/wallpapers/<id>.jpg` | Fondo 1440 × 3120, JPEG (mozjpeg, calidad 86, 4:4:4), ~0,6-1 MB. |
| `content/wallpapers/thumbs/<id>.webp` | Miniatura 360 × 780 para la cuadrícula (~30 KB). |

## Generación (`tools/wallpapers`)

- `catalog.mjs`: la lista curada (`WALLPAPERS`: id, categoría, archivo de Commons, título/artista/año en español, foco del recorte `[x%, y%]`) y las categorías (`batalla`, `cristo`, `virgen`, `santos`).
- `search.mjs "consulta" …`: busca candidatas en Commons y muestra solo las de dominio público/CC0 con al menos 1440 × 3120.
- `meta.mjs`: comprueba licencia, autor, fecha y tamaño de todo el catálogo (✗ si algo falla). Las fechas y autorías del catálogo se cotejan con estos metadatos.
- `maxUpscale` (opcional, máximo 1,15) en `catalog.mjs`: excepción para obras únicas que se quedan algo por debajo de 3120 px (p. ej. el ícono de santa Marina, 2845 px → ampliación del 9,7 %, imperceptible). Todas las demás se recortan sin ampliar.
- `fetch-wallpapers.mjs [id…]`: para cada fondo pide los metadatos, **rechaza** licencias que no sean `Public domain`/`CC0` y originales que no permitan el recorte sin ampliar; descarga la miniatura de Commons justa para ese recorte (o el original), la guarda en `tools/wallpapers/.cache/` (ignorada por git), recorta alrededor del foco, redimensiona con lanczos3 y escribe JPEG, miniatura y catálogo. Reutiliza lo ya generado; con ids, regenera solo esos. Espera 5 s entre descargas de `upload.wikimedia.org` y reintenta ante 429/5xx.

```sh
node tools/wallpapers/meta.mjs
node tools/wallpapers/fetch-wallpapers.mjs            # todo lo que falte
node tools/wallpapers/fetch-wallpapers.mjs tiepolo-inmaculada   # rehacer uno (p. ej. tras cambiar el foco)
```

Para añadir un fondo: buscar con `search.mjs`, añadirlo a `catalog.mjs`, comprobar con `meta.mjs`, generar, revisar el recorte (la miniatura) y ajustar `focus` si hace falta. Después, commit y push de `content/wallpapers/`.

## En la app

- `apps/web/src/lib/wallpapers/catalog.ts`: carga del catálogo (se guarda para usarlo sin conexión), descarga con progreso y **verificación sha256**, almacenamiento en **Cache Storage** (`lux-wallpapers-v1`; no usa IndexedDB, así que no cambia la versión de la base de datos), lectura y borrado.
- `apps/web/src/components/wallpapers/WallpapersPage.tsx`: cuadrícula con filtros por categoría y «Descargados»; visor a pantalla completa con **vista de bloqueo** (hora y fecha superpuestas), descarga, «Poner como fondo» (inicio, bloqueo o los dos), «Guardar en galería» (Imágenes/Lux) y «Eliminar descarga»; espacio usado y «Eliminar todos». Crédito de cada obra con enlace a su procedencia.
- `apps/web/src/lib/native/wallpaper.ts` + `LuxWidgetPlugin.setWallpaper` (Java): `WallpaperManager.setBitmap` con `FLAG_SYSTEM`/`FLAG_LOCK`, en un hilo aparte. Permiso `android.permission.SET_WALLPAPER` en el manifiesto (permiso normal: no muestra diálogo y no afecta a la ficha de seguridad de datos). En la web solo se ofrece guardar la imagen.

## Licencias

Solo obras de dominio público o CC0 (reproducciones fotográficas fieles de obras 2D en dominio público). El recorte vertical es de Lux. Ver [SOURCES_AND_LICENSES.md](SOURCES_AND_LICENSES.md#fondos-de-pantalla).
