# Arte sacro

Cuadros de dominio público de Wikimedia Commons para la app (ver `docs/DISENO_V2.md`, sección «Arte»).

- `catalog.mjs`: lista clave(s) → archivo de Commons → foco del recorte, con título, artista y año en español.
- `fetch-art.mjs`: consulta la API de Commons (metadatos y licencia; se guardan en `.cache/meta.json`), **se detiene si alguna obra no es dominio público/CC0** (salvo `allowLicense`), descarga la miniatura de 720 px (`iiurlwidth=720`; si falla, la de 960 px) a `tools/art/.cache/` (ignorada por git), la recorta alrededor del foco (entre 4:5 y 4:3), la convierte a WebP de 720 px de ancho (calidad 70, bajando hasta ≤ 70 KB) en `apps/web/public/art/<clave-con-guiones>.webp` y regenera el bloque `GENERADO` de `apps/web/src/lib/art.ts`.

```
node tools/art/fetch-art.mjs          # todo (varias pasadas hasta completar; reutiliza la caché)
node tools/art/fetch-art.mjs --meta   # solo comprobar licencias
```

Usa `sharp` de `apps/web`. Envía un `User-Agent` descriptivo genérico, espera ~5 s entre peticiones a `upload.wikimedia.org`, reintenta con espera exponencial ante 429/5xx/«fetch failed» y hace hasta 4 pasadas (60 s entre ellas); si quedan imágenes pendientes sale con código 2 y basta volver a ejecutarlo. Fuerza IPv4 primero (`dns.setDefaultResultOrder`). Lo descargado se reutiliza de la caché.

## Encuadre: punto de interés (`face`)

Cada entrada puede llevar `face:"x% y%"`: la cara principal (o el centro de un grupo de caras) en % del archivo **original** de Commons. Sirve para dos cosas:

- **Recorte** (`geometry.mjs`, común a `fetch-art.mjs` y `fetch-art-hd.mjs`): si el recorte 4:5/4:3 alrededor de `focus` dejaría la cara fuera o pegada a un borde, se desplaza para incluirla.
- **Colocación en la app**: `fetch-art.mjs` escribe en `art.ts` la proporción del WebP (`ratio`) y la cara ya traducida al recorte (`poi`). `lib/artFocus.ts` + `.art-poi`/`.art-cq` (globals.css) colocan la imagen con unidades de contenedor para que la cara quede al 40 % de la altura visible (30 % en el fondo de `PrayerScreen`; descontando la capa oculta del parallax en `ArtHeader`) en cualquier proporción: tarjetas 4:5, 16:9, 2:1, 5:2 y cabeceras a sangre de 5:1. Sin `poi` (paisajes, obras sin caras) se usa `focus` como object-position. La imagen para compartir (`shareImage.ts`) y el vuelo tarjeta→cabecera (`motion/shared.ts`) usan el mismo cálculo.

Los puntos se detectaron con YuNet (OpenCV) sobre las copias de `.cache/` y se revisaron a ojo con montajes en 16:9, 2:1 y 5:2; unas 35 obras se corrigieron a mano (la cara mayor no siempre es la del protagonista: querubines, demonios, figuras secundarias). Al cambiar `face`, `focus` o `file` de una obra, regenerar solo esa: `node tools/art/fetch-art.mjs --only=<nombre>` y `node tools/art/fetch-art-hd.mjs --only=<nombre>` (`<nombre>` = clave principal con guiones). `.cache/sources.json` recuerda de qué archivo salió cada copia en caché y la descarta si la obra cambia de archivo.

## Claves

- `set:<conjunto>`, `mystery:<conjunto>-<n>`, `novena:<id>`, `moment:morning|midday|afternoon|night`, `category:<id>`, `home:default`.
- `prayer:<id>`: una imagen propia por oración (ids en `tools/ingest/sources/prayers/prayers/*.json`). La UI pasa `[prayer:<id>, category:<cat>, home:default]` (`artForAny`), así que una oración sin imagen cae a la de su categoría.
- `book:<packId>` (`bible.BLL`, `doc.azul`…): portada de la Biblioteca. Respaldos genéricos `book:bible` y `book:doc` para packs de otros catálogos (`bookArtKeys`).
- `art.test.ts` exige imagen propia para cada oración, novena, categoría, momento y libro del catálogo, ≤ 75 KB por imagen y ≤ 9 MB en total.

Un mismo cuadro sirve a varias claves (`keys`; la primera da nombre al archivo). Para añadir arte: nueva entrada en `catalog.mjs` y volver a ejecutar.

## Notas de licencia y reutilizaciones

- Fátima (novena y oración) usa la Virgen del Rosario de Sassoferrato. Divina Misericordia y la coronilla usan el hijo pródigo de Rembrandt (la imagen de Kazimirowski es de 1934).
- Los libros con retrato usan fotografías o grabados de dominio público (Darío, Garcilaso, Tomás de Kempis, Martí, Teresita con Céline).
- Guadalupe usa una fotografía CC0 de la imagen de la tilma; santa Teresita, una fotografía de 1895.
- Se prefieren `Public domain`/PD-Art/CC0. Una licencia CC BY o CC BY-SA solo se acepta si no hay otra imagen fiel (ver abajo).

- San Martín de Porres usa su retrato del siglo XVII (Monasterio de Santa Rosa, Lima). Sin versión HD: la fuente es pequeña.
- **Nunca** se usa como retrato de un santo un cuadro de otra persona: mejor la tarjeta sin imagen.

## Recorte previo (`cut`)

`cut:"x y ancho alto"` (en % del original) aísla a la persona antes de encuadrar: quita marcos, fondos o escenas alrededor. `focus` y `face` se miden sobre el recorte. Estas entradas no tienen versión HD.

## Excepciones de licencia (CC BY y CC BY-SA)

| Clave | Autor en Commons | Licencia |
|---|---|---|
| `saint:carlo-acutis` | AndyScott | CC BY-SA 4.0 |
| `saint:rafael-guizar-y-valencia` | Isaacvp | CC BY-SA 4.0 |
| `saint:carlos-lwanga-y-companeros` | Wulman83 | CC BY-SA 4.0 |
| `saint:bartolome-gutierrez` | EnchiladasyZacahuil | CC BY-SA 4.0 |
| `saint:facundo-y-primitivo` | Parroquia de San Facundo y San Primitivo, Las Quintanillas | CC BY 3.0 |
| `saint:jose-moscati` | Inviaggio | CC BY-SA 3.0 |
| `saint:isabel-de-la-trinidad` | Willuconquer | CC BY-SA 3.0 |
| `saint:maravillas-de-jesus` | José Luiz | CC BY-SA 3.0 |
| `saint:miguel-febres-cordero` | NN (sin identificar) | CC BY 4.0 |

Se marcan con `allowLicense`; `fetch-art` solo las acepta si Commons declara exactamente esa licencia. Autor y licencia se guardan en `art.ts`, se muestran en la Galería y van en el crédito al compartir una cita con ese cuadro (`creditLine`).
