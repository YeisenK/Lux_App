# Política de privacidad / Privacy Policy

Última actualización / Last updated: 2026-12-12

## Español

**Lux** (`io.github.yeisenk.lux`, y la web https://yeisen.dev/lux) funciona sin cuenta. Si no creas una, nada de lo tuyo sale de tu dispositivo. Si creas una cuenta (es **opcional**), guardamos lo necesario para sincronizar tus datos entre dispositivos, como se explica abajo.

### Sin cuenta

- **No hay anuncios, ni analítica, ni rastreadores.** La única excepción es opcional: si transmites a Chromecast desde la app, el SDK de Google Cast envía a Google registros anónimos de su propio uso (ver «En la tele»).
- Todo lo que generas (marcadores, historial de lectura, posición, ajustes, diario, rutinas, paquetes de contenido descargados) se guarda **únicamente en tu dispositivo**, en el almacenamiento local de la aplicación. No tenemos acceso a esos datos.
- Los **avisos** (versículo, oración, rutinas, liturgia, aniversarios de tus difuntos) son notificaciones **locales** programadas en tu teléfono; no pasan por ningún servidor. Android te pide permiso para mostrarlas y puedes negarlo o desactivarlas. Los avisos de aniversarios no muestran el nombre en la pantalla de bloqueo salvo que lo actives.
- **En la tele**: al transmitir un rezo a Chromecast (desde la app o desde la web en Chrome), el texto del paso, el nombre que hayas escrito en ese rezo y la voz viajan de tu dispositivo al televisor por tu red; el televisor carga el receptor de Lux, las imágenes y la voz desde yeisen.dev. En la app, Chromecast usa el SDK de Google Cast de los servicios de Google Play, que solo se activa cuando tocas «Transmitir». Según Google, ese SDK envía a Google, cifrados, registros anónimos de descubrimiento de dispositivos, sesiones e información del teléfono y de la app, para medir y mejorar Cast; no llevan identificadores que te identifiquen, no se comparten con terceros, se guardan poco tiempo y no se pueden desactivar ni borrar ([detalle](https://developers.google.com/cast/docs/android_sender/data_disclosure)). Si no quieres enviarlos, usa la duplicación de pantalla de Android en lugar de «Transmitir».
- Los **libros que importas** (EPUB, PDF, texto…) se leen y guardan solo en tu dispositivo; nunca se suben, tampoco con cuenta.
- El widget «Versículo del día» muestra texto guardado en tu dispositivo y no hace peticiones de red.
- La aplicación hace **peticiones de descarga** a los repositorios de contenido que elijas (por defecto `github.com/YeisenK/Lux_App`, servido por GitHub). No contienen datos personales, pero esos servidores pueden registrar tu dirección IP y los datos técnicos habituales de la conexión según sus propias políticas.

### Con cuenta (opcional)

Si creas una cuenta para sincronizar, nuestro servidor (alojado en Hostinger, con Cloudflare delante como red de entrega y protección) guarda:

- **Tu correo electrónico**, para identificarte, verificar la cuenta y recuperar la contraseña. Solo te escribimos para eso; no enviamos publicidad.
- **Tu contraseña**, únicamente como resumen criptográfico (hash Argon2id); nunca en claro.
- **Los datos que sincronizas**: marcadores, subrayados y notas, historial y posición de lectura, ajustes, favoritos, rutinas y su registro, progreso de novenas y rosarios, colecciones, tus santos (el del año, los de devoción y el motivo que escribas), la lista de **En memoria** (nombre de tus difuntos, parentesco, fecha y nota, si los escribes), la lista de libros importados (título y metadatos, no los archivos) y las **entradas de tu diario**. El diario se guarda en el servidor sin cifrado de extremo a extremo; si prefieres que no salga del dispositivo, no uses la cuenta o no escribas ahí nada que no quieras sincronizar.
- **Datos de las sesiones**: dirección IP, navegador o dispositivo (user agent) y fechas de inicio de sesión, para que puedas ver y cerrar tus sesiones activas y para proteger la cuenta frente a abusos.

- **Rol de la cuenta**: toda cuenta es de tipo «usuario». Si pides acceso a la sección para educadores (opcional), guardamos tu **solicitud** (centro, nivel, motivo que escribas, estado y fechas) y, si se aprueba, el rol «educador» con su fecha. Se envía un correo al administrador cuando llega la solicitud y a ti cuando se resuelve. Se borra al borrar la cuenta.
- **Registro de acciones de administración**: las acciones del administrador sobre cuentas (cambiar un rol, verificar un correo, cerrar sesiones, resolver una solicitud) quedan anotadas con la fecha, la cuenta afectada y la IP del administrador, para poder auditarlas. No incluye contraseñas ni datos sincronizados.

**Qué ve la persona administradora**: desde un panel privado solo ve datos de la cuenta: **correo, nombre, rol, fechas de alta y de último uso, y tus sesiones activas** (dispositivo/navegador, IP y fechas), además de tus solicitudes de educador. **Nunca** ve lo que sincronizas (marcadores, notas, diario, ajustes…): el panel no puede leerlo. No puede ver tu contraseña, y para cada cambio tiene que volver a introducir la suya.

Estos datos se usan **solo** para el funcionamiento de la cuenta y la sincronización. **No se venden ni se comparten con terceros**, salvo los proveedores que alojan y protegen el servicio (Hostinger y Cloudflare), y lo que exija la ley. Todo viaja cifrado (HTTPS).

### Borrar tus datos

- **Cuenta**: en la app o en la web, *Mi espacio → Cuenta → Borrar mi cuenta*. Se borran de inmediato del servidor tu correo, tus sesiones y todos tus datos sincronizados. También puedes hacerlo desde el navegador en https://yeisen.dev/lux/cuenta/ (tras iniciar sesión), o pedirlo abriendo una incidencia en GitHub o escribiendo al correo de contacto de la ficha de Google Play.
- **Datos locales**: desde Ajustes o desinstalando la aplicación.
- Las copias de seguridad se crean solo cuando tú las pides. Android puede incluir los datos de la app en las copias automáticas del dispositivo (por ejemplo, Copia de seguridad de Google) según tus ajustes; eso lo gestiona Android.

La aplicación no está dirigida a menores de 13 años.

Contacto: abre una incidencia en https://github.com/YeisenK/Lux_App/issues

## English

**Lux** (`io.github.yeisenk.lux`, and the web app at https://yeisen.dev/lux) works without an account. Without one, nothing of yours leaves your device. If you create an account (it is **optional**), we store what is needed to sync your data across devices, as described below.

### Without an account

- **No ads, no analytics, no trackers.** The only, optional, exception: if you cast to Chromecast from the app, the Google Cast SDK sends Google anonymous logs about its own use (see «On the TV»).
- Everything you create (bookmarks, reading history, position, settings, journal, routines, downloaded content packs) is stored **only on your device**. We have no access to it.
- **Reminders** (including anniversaries of your deceased) are **local** notifications scheduled on your phone; they go through no server. Anniversary reminders don't show the name on the lock screen unless you turn that on.
- **On the TV**: when you cast a prayer to Chromecast (from the app or from the web in Chrome), the step text, any name you entered for that prayer and the voice travel from your device to the TV over your network; the TV loads Lux's receiver, images and voice from yeisen.dev. In the app, Chromecast uses the Google Cast SDK from Google Play services, which only starts when you tap «Cast». According to Google, that SDK sends Google encrypted, anonymous logs of device discovery, sessions and phone and app information to measure and improve Cast; they carry no identifiers that identify you, are not shared with third parties, are kept briefly and cannot be turned off or deleted ([details](https://developers.google.com/cast/docs/android_sender/data_disclosure)). To avoid them, use Android screen mirroring instead of «Cast».
- **Books you import** (EPUB, PDF, text…) stay on your device; they are never uploaded, not even with an account.
- The "Verse of the day" widget makes no network requests.
- The app makes **download requests** to the content repositories you choose (by default `github.com/YeisenK/Lux_App`, served by GitHub). They carry no personal data, but those servers may log your IP address under their own policies.

### With an account (optional)

If you create an account to sync, our server (hosted at Hostinger, behind Cloudflare as CDN and protection) stores:

- **Your email address**, to identify you, verify the account and reset your password. We only email you for that; no marketing.
- **Your password**, only as a cryptographic hash; never in plain text.
- **The data you sync**: bookmarks, highlights and notes, reading history and position, settings, favorites, routines and their log, novena and rosary progress, collections, your saints (saint of the year, devotions and the reason you write), the **In memory** list (names of your deceased, relationship, date and note, if you write them), the list of imported books (title and metadata, not the files) and your **journal entries**. The journal is stored on the server without end-to-end encryption.
- **Session data**: IP address, browser/device (user agent) and sign-in dates, so you can see and close your active sessions and to protect the account from abuse.

- **Account role**: every account is a regular "user". If you ask for access to the educators section (optional), we store your **request** (institution, level, the reason you write, status and dates) and, if approved, the "educator" role with its date. An email is sent to the administrator when the request arrives and to you when it is resolved. It is deleted when you delete your account.
- **Administration action log**: administrator actions on accounts (changing a role, verifying an email, closing sessions, resolving a request) are recorded with the date, the affected account and the administrator's IP, so they can be audited. It contains no passwords or synced data.

**What the administrator can see**: from a private panel, only account data: **email, name, role, sign-up and last-use dates, and your active sessions** (device/browser, IP and dates), plus your educator requests. They **never** see what you sync (bookmarks, notes, journal, settings…): the panel cannot read it. They cannot see your password, and must re-enter their own for every change.

This data is used **only** to run your account and sync. **It is not sold or shared with third parties**, except the providers that host and protect the service (Hostinger and Cloudflare) and where required by law. Everything travels encrypted (HTTPS).

### Deleting your data

- **Account**: in the app or on the web, *My space → Account → Delete my account*. Your email, sessions and all synced data are deleted from the server immediately. You can also do it from a browser at https://yeisen.dev/lux/cuenta/ (after signing in), or request it by opening a GitHub issue or emailing the contact address in the Google Play listing.
- **Local data**: from Settings or by uninstalling the app.
- Android may include the app's data in device backups depending on your settings; that is handled by Android.

The app is not directed at children under 13.

Contact: open an issue at https://github.com/YeisenK/Lux_App/issues
