# Google Play: Seguridad de los datos, clasificación y público

Última actualización: 2026-12-13 (v0.11.0, versión 14).

**Cambios de la 0.11.0 en el formulario:**
- Lo nuevo que se sincroniza (santos y lista «En memoria») cae en «Otro contenido generado por el usuario», ya declarado.
- **Chromecast nativo (SDK de Google Cast, `play-services-cast-framework`)**: según Google ([divulgación del SDK](https://developers.google.com/cast/docs/android_sender/data_disclosure)) el SDK envía a Google, cifrados y anónimos, registros de su uso (descubrimiento, sesiones, información del dispositivo y de la app) para medir adopción y rendimiento y detectar fallos; no los comparte con terceros y no se pueden desactivar. En Lux solo se activa al tocar «Transmitir». Lo prudente es declarar, como **Recopilados** (no compartidos, cifrados en tránsito, **opcionales**):
  - *Actividad en la app › Interacciones con la app*: añadir la finalidad **Análisis** (ya estaba declarada para la sincronización).
  - *Información y rendimiento de la app › Diagnósticos*: finalidad **Análisis**.
- Permisos nuevos en el APK: solo `ACCESS_NETWORK_STATE` (del SDK de Cast). `FOREGROUND_SERVICE` se quita (servicio de reconexión desactivado).

## Formulario «Seguridad de los datos» (Play Console > Contenido de la aplicación)

Desde la 0.9.0 la app ofrece **cuenta opcional** (correo + contraseña) para sincronizar con https://yeisen.dev/lux. Hay que declararlo.

**Recopilación y seguridad**

| Pregunta | Respuesta |
|---|---|
| ¿Tu app recopila o comparte alguno de los tipos de datos requeridos? | **Sí** |
| ¿Todos los datos se cifran en tránsito? | **Sí** (HTTPS) |
| ¿Cómo se crean las cuentas? | **Nombre de usuario/correo y contraseña** (no OAuth). Marca también que **se puede usar la app sin cuenta** si lo pregunta. |
| ¿Ofreces una forma de solicitar la eliminación de la cuenta/datos? | **Sí**. URL para borrar la cuenta: `https://yeisen.dev/lux/cuenta/` (también vale la de la política: `https://github.com/YeisenK/Lux_App/blob/main/PRIVACY.md#borrar-tus-datos`). |
| Política de privacidad (URL) | https://github.com/YeisenK/Lux_App/blob/main/PRIVACY.md |

**Tipos de datos** (para todos: *Recopilados* = Sí, *Compartidos* = **No**, *Procesados de forma efímera* = No, *Obligatorio u opcional* = **Opcional**, finalidad = **Funcionalidad de la app** y **Gestión de la cuenta**):

| Categoría Play | Tipo | Por qué |
|---|---|---|
| Información personal | **Dirección de correo electrónico** | Identificar la cuenta, verificarla, recuperar la contraseña |
| Información personal | **ID de usuario** | Id interno de la cuenta |
| Mensajes (o «Otro contenido generado por el usuario») | **Otro contenido generado por el usuario** | Diario, notas, subrayados, marcadores y colecciones sincronizados; desde la 0.11, también tus santos (con el motivo que escribas) y la lista «En memoria» (nombre de tus difuntos, parentesco, fecha y nota) |
| Actividad en la app | **Interacciones con la app** / **Otras acciones** | Historial y posición de lectura, rutinas, progreso de novenas y rosarios, favoritos |
| Información y rendimiento de la app | **Diagnósticos** (desde la 0.11.0) | Solo los registros anónimos del SDK de Google Cast al usar Chromecast desde la app; Lux no tiene registros de fallos propios |
| Identificadores de dispositivo u otros | **Opcional declararlo**: la IP y el user agent de cada sesión se guardan para mostrar las sesiones activas y frenar abusos. Lo prudente es marcar *Identificadores de dispositivo u otros* con finalidad **Prevención de fraudes, seguridad y cumplimiento**. |

Ubicación: **no se declara**. La app pide solo ubicación **aproximada** (`ACCESS_COARSE_LOCATION`) cuando pulsas «Cerca de mí» en Santuarios; se usa en el dispositivo para ordenar por distancia y no se envía a ningún servidor. No usa ubicación precisa ni en segundo plano.

No se recogen: ubicación, contactos, fotos, audio, archivos (los libros importados no se suben), datos financieros ni de salud.

Justificación del resto: sin cuenta, todo sigue solo en el dispositivo (IndexedDB del WebView). No hay SDK de analítica, publicidad ni fallos propios; el SDK de Google Cast (solo al usar Chromecast) envía sus registros anónimos a Google, como se explica arriba. Las descargas de contenido van a GitHub u otros repositorios que el usuario añada. Permisos declarados: `INTERNET`, `ACCESS_NETWORK_STATE` (SDK de Cast) y `POST_NOTIFICATIONS` (más `RECEIVE_BOOT_COMPLETED` y `WAKE_LOCK` del plugin de notificaciones locales; sin alarmas exactas).

## Otras declaraciones de contenido

- **Anuncios**: No contiene anuncios.
- **Acceso a la aplicación**: casi todo funciona sin cuenta, pero la sincronización requiere iniciar sesión. Elige «Todas o algunas funciones están restringidas» y da a Google una **cuenta de prueba** (correo y contraseña de una cuenta ya verificada en yeisen.dev/lux, sin cambio de contraseña pendiente), con la instrucción: «Mi espacio → Iniciar sesión para sincronizar».
- **ID de publicidad**: No se usa (no declara `AD_ID`).
- **Aplicación gubernamental / financiera / salud / noticias**: No.
- **Compras dentro de la aplicación**: No. App gratuita.
- **Público objetivo y contenido**: grupos de edad **13-15, 16-17 y 18+** (o 18+ si prefieres evitar el cumplimiento de «Diseñado para familias»). No marcar menores de 13: no es una app infantil y no se anuncia como tal.
- **¿Atrae involuntariamente a niños?**: No.

## Categoría sugerida

- Tipo: **Aplicación**. Categoría: **Libros y obras de consulta** (alternativa: Estilo de vida). Etiquetas: Biblia, religión, lectura, libros.
- Datos de contacto: correo del desarrollador (obligatorio) y sitio web https://github.com/YeisenK/Lux_App

## Clasificación de contenido (cuestionario IARC)

Categoría del cuestionario: **Referencia, noticias o educación** (o «Otros» si no encaja). Respuestas:

| Pregunta | Respuesta |
|---|---|
| Violencia (gráfica, contra personas/animales) | No. *(Los textos bíblicos y literarios descargables pueden contener episodios bélicos o de violencia narrados en lenguaje literario, sin imágenes; no es contenido gráfico generado por la app.)* |
| Sangre / gore | No |
| Contenido sexual o desnudez | No |
| Lenguaje soez | No |
| Sustancias controladas (drogas, alcohol, tabaco) | No |
| Juegos de azar o simulados | No |
| Referencias o contenido religioso | **Sí** (textos religiosos: Biblia y devocionales católicos) |
| Contenido generado por usuarios / interacción entre usuarios | No |
| Compartir ubicación | No |
| Compras digitales | No |
| Acceso a internet sin restricciones / navegador web | No (solo se descarga contenido de repositorios; los enlaces externos abren el navegador del sistema) |

Resultado esperado: PEGI 3 / ESRB Everyone / equivalentes bajos. Si el cuestionario sugiere una edad algo mayor por las referencias a violencia en textos literarios, acéptala.
