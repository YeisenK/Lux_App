# Navegación y arquitectura de información (Lux 0.8)

Cinco pestañas en la barra inferior (menú lateral en escritorio): **Inicio · Orar · Biblia · Descubrir · Mi espacio**. Toda ruta de `apps/web/src/app/` se alcanza en **≤ 2 toques** desde una pestaña. Lo vigila `src/lib/navigation.test.ts`: falla si una ruta de `app/` no figura en este mapa o si ninguna pantalla enlaza a ella.

Destino activo de cada ruta: `GROUPS` y `destinationOf` en `components/AppShell.tsx` (el indicador deslizante sigue a ese destino). En escritorio, la barra lateral muestra además los atajos elegidos por la persona (ver [INICIO.md](INICIO.md#atajos)) y, al pie, Cuenta y Ajustes. El modo sencillo conserva su barra de cuatro pestañas (Inicio · Oraciones · Biblia · Ajustes).

## Pestañas

| Pestaña | Ruta raíz | Qué es |
|---|---|---|
| Inicio | `/` | Tarjetas editables del día (Hoy, santo, versículo, novenas…). |
| Orar | `/orar/` | Centro de oración: Rosario, Horas, Misa, novenas, rutinas, Vía Crucis… |
| Biblia | `/leer/` | Lector, comparar y buscar. |
| Descubrir | `/descubrir/` | Buscador + contenido del día (santo, cuadro, cita de los Padres, historia, santuario, oración, Misa, fondos, formación, obras). |
| Mi espacio | `/mas/` | Resumen personal, **Guardados**, **Mi biblioteca**, diario, descargas, fondos, ajustes. |

## Mapa de rutas

Toques: 1 = un enlace visible en la pestaña; 2 = un toque más desde esa pantalla.

| Ruta | Pestaña | Cómo se llega (toques) |
|---|---|---|
| `/` | Inicio | Pestaña Inicio (0). |
| `/hoy/` | Inicio | Tarjeta «Hoy» de Inicio (1); Descubrir > Explorar. |
| `/calendario/` | Inicio | Inicio > tarjeta de temporada (1); Descubrir > Explorar (1); Mi espacio > Explorar (1). |
| `/santo/` | Inicio | Inicio > Santo del día (1); Descubrir > Santo del día (1); Mi espacio > Explorar > Santoral (2). Sin `?id=` muestra el catálogo. |
| `/santos/` | Inicio | «Santos que te acompañan»: atajo «Mis santos» de Inicio (1); Orar > Orar con los santos (1); Descubrir (1); Mi espacio (1). |
| `/santos/descubrir/` | Inicio | Descubrir > Descubre a tu santo amigo (1); Santos que te acompañan (2). |
| `/santos/explorar/` | Inicio | Descubrir > Explorar santos (1); Buscar > Santos > Explorar (2). |
| `/orar/` | Orar | Pestaña Orar (0). |
| `/oraciones/` | Orar | Orar > Oraciones (1); Guardados vacío (2). |
| `/oraciones/santos/` | Orar | Orar > Oraciones > Santos (2). |
| `/oracion/` | Orar | Cualquier oración (Orar, Descubrir > «Una oración para hoy», Guardados). |
| `/novenas/` | Orar | Orar > Novenas (1). |
| `/novena/` | Orar | Novena concreta desde Orar, Inicio o Mi espacio (2). Con `&en=<id>` llega desde En memoria y rellena la intención con el nombre (el nombre no va en la URL). |
| `/momento/` | Inicio | Momento de gracia (Hora de Gracia, Porciúncula, Urbi et Orbi…): tarjeta de Inicio la víspera y durante el momento (1); aviso 15 min antes. |
| `/momento/rezar/` | Inicio | Rezo guiado del momento (Hora de Gracia): desde la tarjeta de Inicio mientras dura, o «Rezar guiado» en `/momento/` (2). |
| `/rutinas/` | Orar | Orar > Mis rutinas (1); Mi espacio > Mis rutinas (1). |
| `/rutina/` | Orar | Rutina concreta desde Orar o Mi espacio (2). |
| `/rezar/` | Orar | Reproductor de una rutina: «Rezar» en `/rutina/` (2). |
| `/en-memoria/` | Orar | Orar > Orar con los santos > En memoria (1); Mi espacio (1); atajo «En memoria»; tarjeta de Inicio «En memoria» (opcional); aviso de aniversario. |
| `/en-memoria/entender/` | Orar | En memoria > Para entender (2). |
| `/en-memoria/rezar/` | Orar | En memoria > Rezar guiado (`?que=hoy`) o Novenario guiado (`?que=novenario[&en=<id>]`); `&tv=1` abre en modo TV (2). |
| `/rosario/` | Orar | Orar > Rosario (1); Inicio > Rosario de hoy (1); En memoria > Rosario por los difuntos (`?difuntos=1`) o de velorio (`?difuntos=velorio`) (2). |
| `/rosario/historial/` | Orar | Rosario > Historial (2); Mi espacio > Mi oración (1). |
| `/misa/` | Orar | Orar > La Santa Misa (1); Descubrir > Para rezar (1). |
| `/misa/librito/` | Orar | Misa > Librito (2). |
| `/horas/` | Orar | Orar > Oración de las Horas (1); Inicio > Laudes (1). |
| `/via-crucis/` | Orar | Orar (1); Descubrir > Para rezar (1). |
| `/via-lucis/` | Orar | Orar (1); Descubrir > Para rezar (1). |
| `/adoracion/` | Orar | Orar (1); Descubrir > Para rezar (1). |
| `/examen/` | Orar | Orar (1); Descubrir > Para rezar (1). |
| `/confesion/` | Orar | Orar (1); Descubrir > Para rezar (1); Examen > Confesión (2). |
| `/leer/` | Biblia | Pestaña Biblia (0). |
| `/comparar/` | Biblia | Biblia > Comparar (1); Mi espacio > Explorar (1). |
| `/buscar/` | Biblia | Descubrir > buscador (1); Biblia > Buscar (1); Mi espacio > Explorar (1). |
| `/descubrir/` | Descubrir | Pestaña Descubrir (0). |
| `/formacion/` | Descubrir | Descubrir > Formación (1). |
| `/catecismo/` | Descubrir | Descubrir > Formación > Catecismo (1-2). |
| `/documentos/` | Descubrir | Descubrir > Formación (1-2). |
| `/documento-iglesia/` | Descubrir | Descubrir > documento del día (1); Formación > Documentos (2). |
| `/diccionario/` | Descubrir | Descubrir > Formación (1-2). |
| `/latin/` | Descubrir | Descubrir > Explorar > Latín (1); Formación (2). |
| `/itinerario/` | Descubrir | Formación > Itinerarios (2). |
| `/galeria/` | Descubrir | Descubrir > Cuadro del día (1). «Ver imagen en galería», en las pantallas con una imagen de fondo, la abre en esa obra (`?obra=<archivo>`). |
| `/historia/` | Descubrir | Descubrir > Tal día como hoy (1); Inicio > Tal día como hoy (1). |
| `/padres/` | Descubrir | Descubrir > Palabra de los Padres (1). |
| `/santuarios/` | Descubrir | Descubrir > Santuarios (1). |
| `/mas/` | Mi espacio | Pestaña Mi espacio (0). |
| `/guardados/` | Mi espacio | Mi espacio > Guardados (1); Descubrir > Tu espacio (1). Chips: Favoritas, Marcadores, Subrayados y notas, Citas, Fondos, Libros propios (`?t=`). |
| `/marcadores/` | Mi espacio | Alias de `/guardados/?t=marcadores` (se conserva para enlaces antiguos; incluye el historial de lectura). |
| `/biblioteca/` | Mi espacio | Mi espacio > Mi biblioteca (1); Descubrir > De la biblioteca (1). Obras de la app, libros propios e importación. |
| `/documento/` | Mi espacio | Biblioteca > obra (2); Descubrir > obras (1). |
| `/libro/` | Mi espacio | Mi espacio > Mi biblioteca > libro propio (1-2). |
| `/diario/` | Mi espacio | Mi espacio > Mi diario / Accesos (1). |
| `/fondos/` | Mi espacio | Mi espacio > Accesos (1); Descubrir > Fondos destacados (1). |
| `/descargas/` | Mi espacio | Mi espacio > Descargas (1). |
| `/ajustes/` | Mi espacio | Mi espacio > Aplicación (1). |
| `/fuentes/` | Mi espacio | Mi espacio > Aplicación (1). |
| `/cuenta/` | Mi espacio | Mi espacio > tarjeta de cuenta (1); barra lateral > Cuenta. Solo con cuentas (`NEXT_PUBLIC_ACCOUNTS`, ver [CUENTAS.md](CUENTAS.md)); en modo `off` muestra un aviso. |
| `/educadores/` | Mi espacio | Mi espacio > «Educadores» (solo con sesión y cuentas distintas de `off`). Sin rol: solicitud de acceso; con rol `educator`/`admin`: catálogo (Temas, Fuentes, Presentaciones). Ver [PLAN_EDUCADORES.md](PLAN_EDUCADORES.md). |
| `/educadores/item/` | Mi espacio | Desde el catálogo de Educadores (`?id=`). Markdown, o presentación si es `slides`. |
| `/admin/` | Mi espacio | **Sin enlace en ningún menú** (se escribe la dirección). Solo rol `admin`; no existe en Android ni con cuentas `off`. |
| `/entrar/` | Mi espacio | Mi espacio > tarjeta de cuenta > Entrar (1); con cuentas obligatorias, es la pantalla inicial sin sesión. |
| `/registro/` | Mi espacio | Mi espacio > tarjeta de cuenta > Crear cuenta (1); desde Entrar. |
| `/recuperar/` | Mi espacio | Entrar > «¿Olvidaste tu contraseña?» (1). |
| `/restablecer/` | Mi espacio | Enlace del correo de recuperación (`?token=`); si caduca, desde Recuperar. |
| `/verificar/` | Mi espacio | Enlace del correo de verificación (`?token=`); «Reenviar» en Cuenta. |

## Reglas para añadir pantallas

1. Decide su pestaña y añádela a `GROUPS` en `AppShell.tsx` (si no, la barra no se ilumina).
2. Enlázala desde una pestaña (o desde una pantalla a un toque de una pestaña) y añade una fila a la tabla de arriba: `navigation.test.ts` lo exige.
3. Si abre diálogos propios, usa `Modal` o `registerModal` (`lib/native/modalStack.ts`) para que el botón atrás de Android cierre el superior antes de salir de la pantalla.
