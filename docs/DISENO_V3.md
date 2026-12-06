# Diseño v3 · «Liturgia viva» (oscuro)

Sustituye a `DISENO_V2.md` (paleta «Hallow»). Objetivo: quitar el aire genérico (degradados violeta, resplandores, ✦, tarjetas muy redondeadas, píldoras) sin perder el reconocimiento de la app.

## Identidad: el color litúrgico del día
- `components/LitColor.tsx` (montado en `AppShell`) pone `data-lit="violet|green|red|white|rose"` en `<html>` a partir de `useLiturgicalDay` (no recalcula nada).
- `globals.css` deriva de él `--lit` (tono sobrio: morado #5b3f8a, verde #2f6a43, rojo #a12b2b, blanco/oro #b89540, rosa #a84a6e; `--lit-fg` es el texto sobre él) y `--lit-text` (versión legible sobre el fondo: clara en temas oscuros, oscura en Claro/Sepia). `--accent` pasa a valer `--lit-text`. Sin dato: plata neutra. Las pantallas `.theme-prayer` (siempre oscuras) usan la versión clara.
- Tailwind: `bg-lit`, `text-lit-text`, `border-t-lit`; clase `.label-lit` para etiquetas pequeñas.
- Uso: filetes superiores de 2 px, etiquetas (EVANGELIO DEL DÍA), enlaces de acción, pestaña activa de la barra inferior, subrayado de pestañas. Nunca como bloque grande ni degradado.

## Superficies
- Fondo negro (tema Negro, predeterminado); tarjetas `#17171a` con borde `#26262a`, radio 6-8 px (`rounded-md/lg`), sin sombras ni resplandores.
- Títulos de sección y de lectura en Source Serif; interfaz en Inter.
- Botón principal: rectángulo de radio 8. Filtros: pestañas subrayadas (`Chip`) o segmentado rectangular.
- Sin arte, `ArtCard`/`Cover` son superficie lisa con filete litúrgico. El velo inferior solo existe donde hay texto sobre un cuadro.
- Inicio: fecha y tiempo en gris, saludo, cabecera litúrgica plana, Evangelio, Santo del día, accesos rápidos (Laudes, Rosario, Novena).
- Eliminados: `.bg-sacred`, `.bg-moment-*`, resplandores de los reproductores, ✦ de Inicio, `shadow-*`.
- Modo sencillo (`components/simple/**`) conserva botones grandes. Barra inferior igual que antes; «Mi espacio» usa icono de persona.
