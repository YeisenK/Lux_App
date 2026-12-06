# Plan Lux 0.8 — app más profesional (2026-12-06)

Petición: widgets más profesionales, skeleton loaders, pestaña **Descubrir** (buscador + contenido variado), sección **Guardados**, **Biblioteca dentro de Mi espacio**, diseño general más estilizado, todas las funciones accesibles y más contenido descargable.

## Tanda 1 (en paralelo, sin tocar los mismos archivos)

| Agente | Alcance | Archivos |
|---|---|---|
| **A. Navegación** | Barra inferior: Inicio · Orar · Biblia · **Descubrir** · Mi espacio. Descubrir con buscador (el de `/buscar/`) y contenido variado del día. **Guardados** (favoritas, marcadores, subrayados y notas, citas, fondos descargados, libros propios). Biblioteca (libros de la app y propios) dentro de Mi espacio. Auditoría: toda ruta de `app/` alcanzable en ≤ 2 toques. | `AppShell`, `app/descubrir`, `app/guardados`, `app/mas`, `app/biblioteca`, `components/espacio`, `components/discover` |
| **B. Widgets Android** | Rediseño de los 5 widgets (versículo, Evangelio, santo, Rosario, diario): tipografía, esquinas, color litúrgico, claro/oscuro, estados vacíos/cargando, vistas previas en el selector. | `apps/mobile/` y `lib/native/widget*.ts` |
| **C. Contenido** | Más obras descargables de dominio público (clásicos espirituales en español), con licencia verificada, empaquetadas con el pipeline de `tools/ingest`. | `tools/ingest`, `content/` |

## Tanda 2 (tras fusionar A)

| Agente | Alcance |
|---|---|
| **D. Estilo y esqueletos** | Auditoría visual de todas las pantallas (tipografía, espaciado, cabeceras, tarjetas, estados vacíos), esqueletos de carga en cada pantalla con datos, coherencia con `docs/DISENO.md`. |

Cada agente trabaja en su worktree, pasa `typecheck`, `lint`, `test` y las e2e, documenta y hace commit sin coautoría. Se revisa, se fusiona, se prueba en el CI y se instala solo si el usuario lo pide.
