/**
 * E2E tests (docs/architecture.md 9) against `dist-e2e/` (`npm run build:e2e`), never against
 * `public/data`. `E2E_CHROMIUM` names a system Chromium to use instead of the Playwright one.
 */
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const BASE_URL = `http://localhost:${PORT}/`;
const executablePath = process.env.E2E_CHROMIUM;
const isCi = process.env.CI !== undefined;

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: isCi,
  workers: 2,
  // The first load is slow on small machines (Raspberry Pi).
  expect: { timeout: 10_000 },
  reporter: isCi ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: BASE_URL,
    locale: 'cs-CZ',
    trace: isCi ? 'retain-on-failure' : 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        permissions: ['clipboard-read', 'clipboard-write'],
        ...(executablePath === undefined ? {} : { launchOptions: { executablePath } }),
      },
    },
    // NF-29: only in the nightly run (`.github/workflows/nightly.yaml`).
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
  webServer: {
    command: `npx vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: false,
  },
});
