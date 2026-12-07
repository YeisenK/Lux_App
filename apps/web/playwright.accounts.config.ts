import { defineConfig, devices } from '@playwright/test';

// e2e de cuentas (necesitan la API real; ver el comentario de e2e/accounts.spec.ts y docs/CUENTAS.md).
// Web compilada con NEXT_PUBLIC_ACCOUNTS=required y servida con API_PROXY hacia la API PHP:
//   E2E_API=1 E2E_BASE_URL=http://localhost:4620 E2E_MAILDIR=… npx playwright test -c playwright.accounts.config.ts
export default defineConfig({
  testDir: './e2e',
  testMatch: /accounts\.spec\.ts/,
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:4620', trace: 'on-first-retry' },
  projects: [{ name: 'desktop-chrome', use: { ...devices['Desktop Chrome'] } }],
});
