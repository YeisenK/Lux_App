import { defineConfig, devices } from '@playwright/test';

// Pruebas sobre el export estático ya compilado: `PORT=4403 node scripts/serve-out.mjs` y E2E_BASE_URL=http://localhost:4403
export default defineConfig({
  testDir: './e2e',
  testMatch: /(library|features|security|saints|shortcuts|memorials|cast-memorials)\.spec\.ts/,
  timeout: 90_000,
  fullyParallel: false,
  // Gestos con tiempos (pulsación larga): en serie, para que la carga de la máquina no los altere.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: { baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:4403', trace: 'on-first-retry' },
  projects: [
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'] } },
    { name: 'pixel-7', use: { ...devices['Pixel 7'] } },
  ],
  // Sirve la compilación estática (`pnpm build` antes). Con E2E_BASE_URL se usa ese servidor.
  webServer: process.env.E2E_BASE_URL ? undefined : { command: 'node scripts/serve-out.mjs', url: 'http://localhost:4403', reuseExistingServer: true, env: { PORT: '4403' } },
});
