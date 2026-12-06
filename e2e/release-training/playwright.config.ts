import { defineConfig } from 'playwright/test';
import isolated from '../practice/choice.playwright.config';

/** Release-blocking reward paths; the inherited Vite server mounts no real save/API bridge. */
export default defineConfig({
    ...isolated,
    testDir: '..',
    testMatch: [
        '**/practice/v3-victory.spec.ts',
        '**/catacombs/trial-receipts.spec.ts',
        '**/catacombs/door-entry.spec.ts',
        '**/catacombs/accuracy-feedback.spec.ts',
        '**/puzzles/puzzle-light.spec.ts',
    ],
    timeout: 240_000,
    outputDir: '../../test-results/release-training',
    use: { ...isolated.use, baseURL: process.env.LMA_E2E_BASE_URL ?? isolated.use?.baseURL },
    webServer: process.env.LMA_E2E_BASE_URL ? undefined : { ...isolated.webServer, reuseExistingServer: !process.env.CI },
});
