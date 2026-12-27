import { defineConfig } from 'playwright/test';

const port = process.env.KAMENOHRAD_PREVIEW_PORT ?? '8791';
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
    testDir: '.', testMatch: 'kamenohrad-city.spec.ts', timeout: 120_000, workers: 1,
    outputDir: '../../test-results/kamenohrad-city',
    use: { baseURL, screenshot: 'only-on-failure' },
    expect: { timeout: 25_000 },
    webServer: {
        command: 'node --import tsx kamenohrad-city-preview.mjs',
        // Vite serves the menu while the separate chapter is still being built.
        // Start measuring room load only when the packaged expedition exists.
        url: baseURL + '/kamenohrad/Vyprava.html', timeout: 240_000,
    },
    projects: [
        { name: 'desktop', use: { viewport: { width: 1280, height: 720 } } },
        { name: 'tablet', use: { viewport: { width: 1024, height: 768 }, hasTouch: true, deviceScaleFactor: 2 } },
    ],
});
