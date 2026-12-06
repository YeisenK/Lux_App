# La Santa Misa explicada y librito imprimible

Sección `/misa/` (y `/misa/librito/`) añadida el 2026-12-06. Tiene dos usos:

1. **En la app:** entender la Misa a fondo (qué decimos, por qué y de qué pasajes viene) y seguirla durante la celebración.
2. **Impreso:** un librito de 16 páginas media carta para que un principiante lo lleve a Misa.

Las dos cosas salen **de los mismos datos**: si se corrige un texto, se corrige en la app y en el PDF (después de regenerarlo).

## Archivos

| Archivo | Qué contiene |
|---|---|
| `apps/web/src/lib/mass/types.ts` | Modelo: `MassSection`, `MassPart`, `MassLine` (quién habla: `S` sacerdote, `D` diácono, `L` lector, `P`/`T` todos, `R` indicación), `Posture`. |
| `apps/web/src/lib/mass/ordinario.ts` | Las 5 partes (`MASS_SECTIONS`) y los 31 momentos (`MASS_PARTS`), en orden. Cada momento: textos, postura, explicación breve (`brief`), sentido (`meaning`), citas bíblicas con nota (`bible`), historia, consejos, latín, números del Catecismo (`ccc`) y de la IGMR (`igmr`). |
| `apps/web/src/lib/mass/guia.ts` | Temas complementarios: qué es la Misa (con el texto de san Justino), antes de ir, posturas y gestos, quién hace qué, lugares y objetos, colores, año litúrgico y preguntas frecuentes. |
| `apps/web/src/lib/mass/refs.ts` | Convierte las citas («Jn 1,1-3.14») en enlaces al lector. |
| `apps/web/src/lib/mass/mass.test.ts` | Comprueba ids únicos, que cada momento tiene explicación y Biblia, y que **todas** las citas se interpretan. |
| `apps/web/src/components/mass/MisaPage.tsx` | Pantallas: índice, `?parte=<id>`, `?tema=<id>`, `?modo=seguir`. |
| `apps/web/src/components/mass/Booklet.tsx` | Maqueta del librito (portada, cómo usarlo, el ordinario, cómo comulgar, resumen de posturas, glosario, contraportada). `SHORT_RUBRICS` abrevia las indicaciones largas; `FLOW` marca los momentos que pueden partirse entre páginas. |
| `apps/web/src/components/mass/BookletScreen.tsx` | `/misa/librito/`: descarga de los PDF, instrucciones de impresión y vista previa. |
| `apps/web/src/app/globals.css` | Estilos `.booklet`/`.bk-*`: páginas con nombre (`@page booklet`, 5,5 × 8,5 in), número de página, siempre negro sobre blanco; en impresión oculta la navegación (`html.booklet-mode`). |
| `apps/web/scripts/misa-librito.mjs` | Genera los PDF con Playwright a partir de `/misa/librito/`. |
| `apps/web/scripts/impose_booklet.py` | Impone el PDF en cuadernillo (requiere `pypdf`). |
| `apps/web/public/misa/lux-misa-paginas.pdf` | Páginas media carta en orden (para ver en el teléfono). |
| `apps/web/public/misa/lux-misa-folleto.pdf` | Folleto imponido: 4 hojas carta apaisadas, 2 páginas por cara. |

Accesos: Orar → «Sacramentos y adoración» → La Santa Misa; Mi espacio → Mi oración; tarjeta opcional «La Santa Misa» en Inicio (ver [INICIO.md](INICIO.md)). La ruta pertenece al grupo «Orar» de la barra de navegación (`AppShell.tsx`).

## Criterios del contenido

- **Textos del pueblo:** forma usual en México (Misal Romano en español, trato de «ustedes»): saludo, Yo confieso, Gloria, Credo niceno-constantinopolitano, aclamaciones, Santo, Padre nuestro con la doxología, Cordero de Dios, «Señor, no soy digno», despedida.
- **Textos del sacerdote:** solo los diálogos a los que responde el pueblo y las fórmulas tomadas de la Escritura (p. ej. las palabras de la consagración). Las Plegarias eucarísticas, colectas y prefacios **se describen, no se copian** (derechos del Misal; ver [SOURCES_AND_LICENSES.md](SOURCES_AND_LICENSES.md#la-santa-misa-explicada-misa)).
- **Variantes señaladas, no inventadas:** «por muchos» / «por todos los hombres» en la consagración, las tres aclamaciones del Misterio de la fe, la respuesta de la oración de los fieles («Te rogamos, óyenos» u otra) y «cena del Señor» / «cena del Cordero» (Ap 19,9).
- **Posturas:** según la IGMR 43. Las costumbres mexicanas (arrodillarse desde después del Santo hasta la aclamación posterior a la consagración, y otra vez al terminar el Cordero de Dios) van indicadas como costumbre, con «sigue a tu comunidad». Los momentos cuya postura cambia llevan `postureText` («De pie o de rodillas»).
- **Explicaciones:** redacción propia de Lux a partir del Catecismo (CIC), la Instrucción General del Misal Romano (IGMR 2002), Sacrosanctum Concilium, Lumen gentium y el Código de Derecho Canónico (cánones 916, 917, 919, 920, 844, 945-946, 1247-1248). Los datos históricos son los comúnmente admitidos (san Justino, Didaché, Tradición apostólica, Liber Pontificalis, Credo en Roma en 1014, Agnus Dei con san Sergio I, elevación hacia 1200, etc.).
- **Citas bíblicas:** 145 en total, todas verificadas por la prueba de interpretación. Los salmos van con numeración hebrea (la del lector por defecto).
- **Oraciones incluidas en el librito:** comunión espiritual (la misma del devocionario, `comunion-espiritual`) y Alma de Cristo (tradicional, dominio público).

## Regenerar los PDF

Cada vez que cambie `ordinario.ts`, `Booklet.tsx` o los estilos `.bk-*`:

```sh
cd apps/web
pnpm build && PORT=4412 node scripts/serve-out.mjs &   # o: npx next dev -p 3010
node scripts/misa-librito.mjs http://localhost:4412/misa/librito/
```

El script desactiva la hoja de bienvenida (`bc.onboarding.v1`), imprime con `preferCSSPageSize` y llama a `impose_booklet.py`, que rellena con páginas en blanco hasta un múltiplo de 4 (antes de la contraportada) e imprime el número de hojas. **Objetivo: 16 páginas exactas (4 hojas).** Si sale 17 o más, ajustar `SHORT_RUBRICS`, `FLOW` o el tamaño de letra en `.booklet` y revisar visualmente (por ejemplo `pdftoppm -r 60 -png lux-misa-paginas.pdf p && magick montage p-*.png -tile 8x m.png`).

No mezclar `next dev` y `next build` sobre la misma carpeta `.next`: el servidor de desarrollo deja de hidratar (404 de `main-app.js`). Borrar `.next` al cambiar de uno a otro.

## Imprimir (instrucciones para el usuario, también en la app)

Hojas tamaño carta, doble cara, «voltear por el borde corto», al 100 %. Doblar las 4 hojas juntas y engrapar por el doblez. La hoja 1 lleva la contraportada a la izquierda y la portada a la derecha.

## Pendiente / ideas

- Audio de la sección (no hay; generar solo si el usuario lo pide, y nunca dos procesos de Qwen a la vez).
- Variante A5 para otros países y una versión con las formas de España («vosotros»).
- Enlazar desde «Hoy» (lecturas) a «Seguir la Misa».
