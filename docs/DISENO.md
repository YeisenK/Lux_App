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
`AppShell` anima solo `<main>` (Web Animations API: opacidad + 10 px, 280 ms) al cambiar de ruta; la barra inferior y el
menú lateral no se mueven. No hay fundido en la carga en frío. Se descartó la View Transitions API: en el App Router de
Next no hay gancho de ruta estable (habría que interceptar enlaces y el retroceso) y congela la pantalla mientras
carga la ruta; el resultado visual es equivalente.

### Límites
- `Modal` desaparece sin animación de salida (se desmonta al cerrar).
- La cascada solo cubre los hijos directos de `.stagger`; los elementos que llegan tras cargar datos animan mientras la pantalla siga en su primera visita.
