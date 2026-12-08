import { defineConfig } from 'playwright/test';
import isolated from '../practice/choice.playwright.config';

export default defineConfig({
    ...isolated,
    fullyParallel: true,
    testDir: '../practice',
    testMatch: 'mathboard-runtime.spec.ts',
    grep: /shop (sword|shield) uses current board/,
    // Each viewport completes the full real interaction and persistence flow.
    // CPU-rendered Canvas captures on hosted CI need the training-suite budget.
    timeout: 240_000,
    outputDir: '../../test-results/release-preparation',
    use: {
        ...isolated.use,
        // The Canvas-only CI job needs the CPU fallback, not the WebGL job's
        // forced SwiftShader GPU emulation. Runtime tests still assert CANVAS.
        ...(process.env.LMA_CANVAS_SOFTWARE === '1' ? {
            launchOptions: { args: ['--disable-gpu', '--disable-accelerated-2d-canvas'] },
        } : {}),
    },
    webServer: { ...isolated.webServer, reuseExistingServer: !process.env.CI },
});
