# Integración continua (GitHub Actions)

`.github/workflows/ci.yml` se ejecuta en cada push a `main`, en cada pull request y a mano (`workflow_dispatch`). Si llega un push nuevo a la misma rama, se cancela la ejecución anterior.

| Trabajo | Qué comprueba |
|---|---|
| **checks** | `pnpm typecheck`, `pnpm lint`, `pnpm test` (vitest de `shared`, `web` e `ingest`) y `validate-content` (oraciones, novenas, santos, catálogo). |
| **web-e2e** | Compila el export estático y comprueba que los fondos de pantalla no van dentro. Con Playwright (Chromium, escritorio y Pixel 7) prueba el Inicio editable (pulsación larga, botón Editar en escritorio, añadir, tamaños, quitar, persistencia y arrastrar una tarjeta grande de abajo arriba), la Misa (índice, citas, librito y PDF), los fondos (catálogo, descarga verificada y «Descargados», con los archivos de `content/wallpapers` del propio commit), la biblioteca personal, los santos, los atajos, los avisos, la voz bajo demanda y el primer uso sin conexión. Se compila con `NEXT_PUBLIC_CONTENT_BASE=/content/`, como en producción. Si falla, sube `test-results/` como artefacto. |
| **android** | Tras **checks**, compila el APK release **sin firmar** (JDK 21 y Android SDK), comprueba que no incluye fondos y lo sube como artefacto `lux-apk-sin-firmar` (7 días). La firma sigue siendo local (`scripts/build-apk.sh`, ver `ANDROID.md`): en el CI no hay claves. |

## Ejecutar lo mismo en local

```sh
pnpm install --frozen-lockfile && pnpm --filter @bc/shared build
pnpm typecheck && pnpm lint && pnpm test && pnpm --filter @bc/ingest validate-content
cd apps/web && NEXT_PUBLIC_CONTENT_BASE=/content/ pnpm build
npx playwright test -c playwright.static.config.ts    # arranca su propio servidor en :4403
npx playwright test -c playwright.offline.config.ts   # :4402
```

Las pruebas de gestos (`e2e/features.spec.ts`) van en serie (`workers: 1`) y, en el CI, con un reintento, porque dependen de tiempos (pulsación larga de 450 ms).

`e2e/app.spec.ts` (con `next dev` y servidor de catálogo de prueba) no se ejecuta en el CI y hoy no pasa: es anterior a la pantalla de bienvenida, que tapa la página. Hay que adaptarla antes de usarla.
