# Pantalla de Inicio personalizable

Desde el 2026-12-06 el Inicio se arma con **tarjetas** que el usuario elige, quita y reordena, al estilo de Samsung Health. Puede quedarse con una sola, con todas o con ninguna.

## Uso

- Botón **«Editar»** junto al saludo, o **«Editar pantalla de inicio»** al final del Inicio.
- En el editor (pantalla completa):
  - **⊖** quita una tarjeta; **⊕** (en «Añadir tarjetas») la añade al final.
  - **Arrastrar el asa ═** cambia el orden. Con teclado: foco en el asa y flechas ↑/↓.
  - **Restablecer** vuelve a la disposición por defecto; **Quitar todas** deja el Inicio vacío.
  - **Cancelar** (o el botón atrás de Android) sale sin guardar; **Guardar** aplica.

## Tarjetas

| id | Tarjeta | Por defecto |
|---|---|---|
| `hoy` | Hoy: celebración y versículo/Evangelio (`TodayCard`) | sí |
| `santo` | Santo del día | sí |
| `accesos` | Accesos rápidos (Laudes, Rosario, novena) | sí |
| `temporada` | Tiempo litúrgico | sí |
| `historia` | Tal día como hoy | sí |
| `agenda` | Mi oración de hoy (rutina) | sí |
| `favoritas` | Oraciones favoritas | sí |
| `novenas` | Novenas | sí |
| `rosario` | Rosario de hoy | sí |
| `biblia` | Biblia (continuar leyendo, ir a un pasaje; si no hay Biblias, aviso de descarga) | sí |
| `misa` | La Santa Misa | no |
| `lecturas` | Lecturas de la Misa (`/hoy/`) | no |
| `horas` | Oración de las Horas: la hora que toca según la hora local (`suggestHour`) | no |
| `examen` | Examen de conciencia | no |
| `diario` | Mi diario | no |
| `calendario` | Calendario | no |

La disposición por defecto es la misma que tenía el Inicio antes de este cambio: a quien no lo edite no le cambia nada.

## Implementación

- `apps/web/src/lib/home/cards.ts`: catálogo `HOME_CARDS` (id, título, descripción, `defaultOn`), `DEFAULT_HOME_LAYOUT`, `resolveHomeLayout` (descarta ids desconocidos o repetidos), `hiddenCards` y `moveCard`. Pruebas en `cards.test.ts`.
- `UserSettings.homeLayout: string[] | null` (`lib/settings.ts`): ids visibles en orden; `null` = por defecto (si al guardar coincide con el defecto se guarda `null`, para que futuras tarjetas por defecto lleguen también a quien no personalizó). `[]` es válido (Inicio vacío, se muestra un aviso con el botón de editar). Viaja en la copia de seguridad con el resto de ajustes.
- `apps/web/src/components/home/HomeEditor.tsx`: el editor. Se registra en `modalStack` para el botón atrás y bloquea el desplazamiento del fondo.
- `apps/web/src/app/page.tsx` (`NormalHome`): `card(id)` devuelve el componente de cada tarjeta. **Si `hoy` está oculta, `TodayCard` se monta oculto** (`<div hidden>`), porque es quien actualiza el widget «Versículo del día» en modo ciclo; los demás widgets los actualiza `WidgetSync`.
- El **modo sencillo** (`SimpleHome`) no usa tarjetas y no cambia.

## Añadir una tarjeta nueva

1. Añadirla a `HOME_CARDS` (con `defaultOn: false` si no debe aparecer sola a los usuarios actuales).
2. Añadir su `case` en `card(id)` de `app/page.tsx`. Las tarjetas sencillas pueden usar `HomeLink`.
3. Actualizar la tabla de este documento.

Los ids son estables: no renombrarlos, porque están guardados en los ajustes de los usuarios (un id desconocido simplemente se ignora).
