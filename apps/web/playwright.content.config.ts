import { defineConfig, devices } from '@playwright/test';

// Precarga del contenido servido desde el propio sitio. Compila con
//   NEXT_PUBLIC_BASE_PATH=/lux NEXT_PUBLIC_CONTENT_BASE=/lux/content/ NEXT_PUBLIC_PRELOAD_ALL=1 pnpm build
// sirve con `BASE_PATH=/lux PORT=4660 node scripts/serve-out.mjs` y lanza con E2E_BASE_URL=http://localhost:4660
export default defineConfig({
  testDir: './e2e-content',
  timeout: 300_000,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:4660', ...devices['Desktop Chrome'] },
});
