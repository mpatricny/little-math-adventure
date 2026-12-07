import { defineConfig } from 'playwright/test';
import isolated from '../practice/choice.playwright.config';

export default defineConfig({
    ...isolated,
    testDir: '../practice',
    testMatch: 'mathboard-runtime.spec.ts',
    grep: /shop (sword|shield) uses current board/,
    // Each viewport completes the full real interaction and persistence flow.
    // CPU-rendered Canvas captures on hosted CI need the training-suite budget.
    timeout: 240_000,
    outputDir: '../../test-results/release-preparation',
    webServer: { ...isolated.webServer, reuseExistingServer: !process.env.CI },
});
