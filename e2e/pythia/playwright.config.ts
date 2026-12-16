import { defineConfig } from 'playwright/test';

export default defineConfig({
    testDir: '.',
    workers: 1,
    timeout: 100_000,
    expect: { timeout: 12_000 },
    outputDir: '../../test-results/pythia',
    use: {
        baseURL: process.env.LMA_E2E_BASE_URL ?? 'http://127.0.0.1:8001',
        viewport: { width: 1280, height: 720 },
        actionTimeout: 9_000,
        navigationTimeout: 35_000,
        screenshot: 'only-on-failure',
    },
    webServer: process.env.LMA_E2E_BASE_URL
        ? undefined
        : {
              command: 'npm run dev -- --host 127.0.0.1 --port 8001',
              url: 'http://127.0.0.1:8001',
              reuseExistingServer: !process.env.CI,
              timeout: 120_000,
          },
});
