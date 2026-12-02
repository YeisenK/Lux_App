# Repositorio de borradores (no revisados)

Catálogo **separado** del oficial (`content/catalog.json`) con contenido editorial en borrador, pendiente de revisión por el autor del proyecto. No se publica en el catálogo oficial hasta que `status` pase a `reviewed`.

URL para añadirlo en la app (jsDelivr):

```
https://raw.githubusercontent.com/YeisenK/Lux_App/main/content/drafts/catalog.json
```

## Contenido

Ahora mismo no hay borradores. El ciclo «Versículo del día» (`daily.ciclo-tematico`) se revisó y pasó al catálogo oficial en la v0.6.0.

Estructura: `catalog.json` + `packs/<id>.json.gz` (mismo formato 1 que `content/README.md`).

## Uso

Un borrador nuevo se añade aquí con `status: "draft"` hasta que el autor lo revise; luego pasa a `content/catalog.json`.
