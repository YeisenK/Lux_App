# Santos que te acompañan

Espacio personal para elegir santos, conocerlos y pedir su intercesión. No es una red social ni un test de personalidad.

## Rutas

| Ruta | Qué hace |
|---|---|
| `/santos/` | Santo del año, santos personales, confirmación y bautismo, próximas fiestas e historial |
| `/santos/descubrir/` | Recorrido de cinco pasos opcionales y sugerencias razonadas |
| `/santos/explorar/` | Catálogo con búsqueda, filtros en la URL, colecciones y «Conoce un santo» |
| `/santo/?id=` | Ficha. Sin `id`, el catálogo |

## Contenido en dos capas

| Capa | Dónde | Sin conexión |
|---|---|---|
| Ficha base y `profile` (etiquetas, enseñanza y hechos que las justifican) | paquete `saints.es`, incluido en la app | Siempre |
| Ficha ampliada (`SaintDetail`) | `content/saints/<id>.json` | Solo los santos elegidos |

- Fuentes: `tools/ingest/sources/saints/`, `saints-profiles/*.json` y `saints-detail/<id>.json`.
- Compilar: subir `SAINTS_VERSION` en `tools/ingest/src/saints.ts` y ejecutar `pnpm --filter @bc/ingest saints` y `validate-content`.
- El vocabulario cerrado está en `packages/shared/src/saintTaxonomy.ts`. Cada etiqueta exige un hecho en `evidence`; sin él, la validación falla.
- `aliasOf` une dos fichas de la misma persona (San José Obrero y San José).
- La web lee la ficha ampliada de `NEXT_PUBLIC_CONTENT_BASE`; el APK, de GitHub con espejo. Un santo nuevo no se ve en el APK hasta publicar `content/`.

Hoy hay 277 fichas base y una ampliada por cada persona. `remote: true` marca los santos cuya biografía completa solo está en la ficha ampliada: en el paquete, `biography` repite el resumen.

## Fechas

- `celebrations[].calendar` es `general`, el código de un país o `proper`.
- `proper` es para santos que no están en los calendarios de la app. Su fecha es la de su orden, país o diócesis, no siempre la del Martirologio. La ficha dice «Fiesta propia, fuera del calendario general».
- Estos santos no aparecen en el calendario litúrgico, pero sí en «Próximas fiestas» y en los avisos de quien los elige. Lo mismo vale para un santo de otro país.

## Avisos

Se activan en `/santos/` o en `/ajustes/#notificaciones`, con hora y víspera opcional. En la app de Android llegan siempre; en el navegador, solo con Lux abierta. Si alguien los activa desde los santos sin tener otros avisos, el del versículo queda apagado (`settings.notifyVerse`).

## Imágenes

Vienen de Wikimedia Commons (`tools/art/README.md`). `zuniga-flores` no tiene: no se encontró una libre y fiel, y nunca se usa la de otra persona.

## Reglas de redacción

- Solo hechos confirmados en fuentes leídas. La tradición y la devoción popular van en sus apartados de `certainty`.
- Toda cita y toda oración tradicional lleva fuente. Si no se puede cotejar, no se publica.
- Las oraciones propias se dirigen a Dios por intercesión del santo y se rotulan «Composición de Lux». No prometen efectos.

## Datos personales

- `saintCompanions` (Dexie v6) se sincroniza y entra en la copia de seguridad. `saintDetails` es una copia descargada: no se sincroniza y se borra al cerrar sesión.
- Las respuestas del recorrido (`lux.saints.discovery.v1`) se guardan en el dispositivo y, con cuenta, se sincronizan como clave local. Se pueden borrar en la introducción del recorrido.
- Compartir envía solo la ficha pública. Los avisos no dicen la relación ni el motivo.
- La API debe aceptar la tabla `saintCompanions` (`apps/api/src/Sync.php`) antes de publicar un APK que la use. Con una API antigua, el dato queda en el dispositivo y se reintenta.

## Recomendador

`lib/saints/discover.ts` es una función pura, sin red ni IA. Pesan más «quiero fortalecer» y la situación actual; las etiquetas muy comunes pesan menos. Devuelve de 3 a 5 santos variados en época y estado de vida. Si nada encaja, lo dice y propone una selección variada.

## Pruebas

```
pnpm --filter @bc/web test
cd apps/web && NEXT_PUBLIC_CONTENT_BASE=/content/ pnpm build && pnpm exec playwright test -c playwright.static.config.ts saints shortcuts
```
