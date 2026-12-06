import { defineConfig } from 'playwright/test';
import isolated from '../practice/choice.playwright.config';

export default defineConfig({
    ...isolated,
    testDir: '../practice',
    testMatch: 'mathboard-runtime.spec.ts',
    grep: /shop (sword|shield) uses current board/,
    timeout: 120_000,
    outputDir: '../../test-results/release-preparation',
    webServer: { ...isolated.webServer, reuseExistingServer: !process.env.CI },
});
