# En memoria

Rezar por los difuntos: la lista privada de las personas que alguien encomienda, la oración de cada día por ellas, sus aniversarios con aviso opcional, el Rosario y el novenario por los difuntos, noviembre y el Día de Muertos, y una página para entender la doctrina.

El nombre «En memoria» lo eligió el usuario (descartó «Mis difuntos»).

## Pantallas

| Ruta | Contenido |
|---|---|
| `/en-memoria/` | Aviso de noviembre (25 oct-8 nov) que lleva al momento `difuntos-octava`; oración de hoy (Requiem con los nombres); la lista; próximos aniversarios (60 días); avisos; formas de rezar; enlace a «Para entender». Sin personas: invitación a añadir |
| `/en-memoria/rezar/` | Rezo guiado: `?que=hoy` (oración de hoy) o `?que=novenario[&en=<id>]` (el día que toca del novenario). `&tv=1` abre en modo TV |
| `/en-memoria/entender/` | Comunión de los santos, purificación final, sufragios, noviembre e indulgencia, Día de Muertos, novenario y Rosario, duelo. Con fuentes |

Entradas: Orar > Orar con los santos, Mi espacio, el atajo `memoria` (grupo Orar), la tarjeta de Inicio `memoria` (desactivada por defecto) y el aviso de aniversario.

## Datos

Tabla Dexie `memorials` (v7), personal, sincronizada y en la copia de seguridad (`lib/memorials/memorials.ts`):

| Campo | |
|---|---|
| `id` | UUID |
| `name` | Obligatorio, hasta 120 caracteres |
| `relation?` | Texto libre, hasta 60 («mi abuela») |
| `date?` | `YYYY-MM-DD`, o `--MM-DD` si no se recuerda el año |
| `note?` | Privada, hasta 2000 |
| `createdAt`, `updatedAt` | ISO. En sincronización e importación gana el `updatedAt` más reciente |

- **Aniversarios.** Un 29 de febrero se recuerda el 28 en los años no bisiestos. El año mismo del fallecimiento no cuenta como aniversario.
- **Al cerrar sesión** la tabla se borra con las demás (`WIPE_TABLES`). La API la acepta en `Sync.php`. Con una API antigua, el dato queda en el dispositivo y se reintenta.

## Avisos

- **Ajustes:** `notifyMemorials` (desactivado por defecto), `notifyMemorialsTime` (08:00), `notifyMemorialsEve` y `notifyMemorialsNames` (desactivado).
- **Tipo litúrgico:** `memorial`, con slot 9 y prioridad 2.3. Respeta el máximo de 2 avisos al día y lleva a `/en-memoria/`. Se envía un solo aviso al día; el de hoy gana a la víspera de mañana.
- **Texto genérico por defecto,** porque se lee con la pantalla bloqueada: «Hoy recordamos a alguien que encomiendas 🕯️». Con `notifyMemorialsNames` el aviso dice el nombre y, si se conoce, los años: «Hoy se cumplen 3 años de su partida». Nunca muestra el parentesco ni la nota.
- **Dónde se activa:** en la propia pantalla (`MemorialNotice`, como `FeastNotice` de santos) y en Ajustes > Avisos.

## Rosario por los difuntos

La persona elige entre dos formas. Las dos son extras de `rosary.json` y se aplican al rezo, no a los ajustes permanentes (`withSouls` en `lib/rosary/flow.ts`):

| Modo | Extras | Llega con |
|---|---|---|
| Con jaculatoria | `difuntos`: Requiem tras cada misterio | `/rosario/?difuntos=1` |
| De velorio | `difuntos-inicio` (oración por un difunto), `difuntos`, `difuntos-final` (De profundis) | `/rosario/?difuntos=velorio` |

- **Dónde se elige:** el selector «Por los difuntos» del inicio del Rosario. Si se llega desde «En memoria», la intención se rellena con «Por los fieles difuntos».
- **Ajustes:** los extras de difuntos no aparecen sueltos entre los demás extras.
- **Audio:** estas oraciones no tienen clip de audio en el Rosario.

## Novenario

El novenario es la novena existente `por-los-difuntos`.

- **Desde «En memoria»:** se llega con `&en=<id>`. La intención se rellena con «Por <nombre>»; el nombre se lee de la base local y no viaja en la URL.
- **Días cuyo texto dice «N.»:** se recuerda decir el nombre de la persona.
- **Progreso:** hay un solo progreso por novena, así que no se lleva un novenario distinto por cada difunto.

## Rezos guiados

`components/guided/GuidedPlayer.tsx` muestra un paso cada vez, como la rutina y el Rosario. Los pasos los arma `lib/guided/steps.ts`.

- **Avance:** la barra de arriba marca lo rezado. Se avanza con «Amén/Siguiente», deslizando o con las flechas; Esc pausa.
- **Voz:** la del Rosario (`prayerVoice`). Con «Avanzar solo con la voz» (`rosaryAutoplay`) pasa al siguiente paso al terminar cada audio.
- **Oración de hoy:** señal de la cruz, una encomienda con los nombres, De profundis, Padre Nuestro, Ave María, Descanso eterno y señal de la cruz. La encomienda no tiene voz, porque lleva los nombres.
- **Novenario:** la apertura, la lectura, la meditación y la oración del día, y el cierre. «N.» se sustituye por el nombre en pantalla.
  - **Al terminar:** se marca el día. Si la novena no estaba empezada, empieza con la intención «Por <nombre>».
  - **Pantalla final:** sale al instante; el guardado sigue en segundo plano.

### Voz grabada del novenario

`tools/audio` genera las claves `novena:por-los-difuntos:open|close:<i>` y `…:day:<n>:reading|reflection|prayer` (`novenaAudioKey` y `NOVENAS_WITH_VOICE` en `@bc/shared`). Para la voz, el texto se prepara así:

- se quita «N.» y la alternativa «(o a todos los fieles difuntos)»;
- se quitan los párrafos en cursiva (rúbricas y autoría).

Las oraciones del catálogo que cita la novena (señal de la cruz, acto de contrición, De profundis, oración por un difunto…) usan su propia clave `prayer:<id>`.

## En la tele

Hay tres caminos, en los rezos guiados y en el Rosario (también el de velorio):

1. **Modo TV** (botón con una pantalla). Letra grande a pantalla completa (`.tv-mode` en `globals.css`) y controles que se esconden a los 4 s.
   - **Teclas:** Intro, espacio y ← → avanzan o retroceden; ↑ ↓ (o avanzar y retroceder página) recorren un texto largo. Funcionan con teclado o mando. Si el foco está en un botón, Intro activa solo ese botón. Los textos de más de 600 caracteres usan una letra algo menor (`.tv-long`).
2. **Chromecast** (botón «Transmitir»). Usa Google Cast (`lib/cast/cast.ts`, emisor web) y el receptor `public/cast/index.html` (se sirve en `/lux/cast/`).
   - **En la tele:** se ve el paso y, si hay voz elegida, la tele reproduce el audio. Descarga el paquete de voz del mismo sitio y avisa al teléfono al acabar cada clip, para avanzar solo.
   - **Dónde funciona:** en Chrome de escritorio y de Android (emisor web) y en el APK desde la 0.11.0 con el plugin nativo `LuxCast` (`apps/mobile/android/.../LuxCastPlugin.java`, SDK `play-services-cast-framework` + `mediarouter`; la WebView no tiene Cast). El plugin abre el selector de dispositivos de Android y pasa los mismos mensajes JSON; `cast.ts` lo elige si corre en la app. Desde el APK, las imágenes y la voz se le pasan a la tele con URLs de `https://yeisen.dev/lux/` (`castAssetUrl`, `castPackUrl`), porque la tele no puede abrir `https://localhost/`.
   - **Id del receptor en el APK:** recurso `cast_app_id`, que Gradle toma de la variable de entorno `CAST_APP_ID` o, si no está, del id actual (`E32D2182`, en `app/build.gradle`). Sin Google Play Services, el botón no aparece. El SDK de Cast solo se arranca al tocar «Transmitir» (envía a Google registros anónimos de uso, ver `PRIVACY.md`); antes, el botón aparece si hay Google Play Services. El servicio de reconexión está desactivado y se quitan del manifiesto el servicio y `FOREGROUND_SERVICE`.
3. **Sin nada más:** «Transmitir…» del menú de Chrome, o «Transmitir pantalla» / «Smart View» de Android, más el modo TV. La ayuda «¿Cómo verlo en la tele?» lo explica.

### Activar Chromecast (una vez)

1. Registrarse en la consola de Google Cast SDK (https://cast.google.com/publish), con un pago único de 5 USD.
2. «Add new application» › «Custom Receiver», con la URL exacta `https://yeisen.dev/lux/cast/` (sin nada después de la barra final).
3. Copiar el *Application ID* y guardarlo en el repositorio como variable o como secreto (Settings › Secrets and variables › Actions) con el nombre `CAST_APP_ID`. No es un dato sensible: acaba visible en la web. El despliegue lo pasa como `NEXT_PUBLIC_CAST_APP_ID`. Sin él no aparece el botón «Transmitir».
4. **Mientras la aplicación no esté publicada,** solo la ven los Chromecast registrados como dispositivos de prueba en la consola, con su número de serie. Publicarla la abre a todos.

**CSP:** `apps/api/hostinger/root.htaccess` permite `https://www.gstatic.com` (los SDK de Cast) en `script-src` y `connect-src`, y `data:` en `media-src` (el receptor reproduce los clips así).

## Doctrina y fuentes

- **Fuentes de «Para entender»:** CIC 958, 1030-1032, 1371 y 1479; *Enchiridion Indulgentiarum* (4.ª ed., 2004), concesión 29; 2 M 12,43-46; Jn 11.
- **Costumbres populares:** el Día de Muertos, el novenario y el Rosario de velorio se presentan como costumbres populares, no como ritos litúrgicos.
- **Efectos:** no se promete ningún efecto de las oraciones.
- **La cita de 2 M 12,46** es la que trae el Catecismo en el n. 958.
