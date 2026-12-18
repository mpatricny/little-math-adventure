import { defineConfig } from 'playwright/test';
import path from 'node:path';

export default defineConfig({
    testDir: '.', testMatch: ['build-smoke.spec.ts', 'mountain-saves.spec.ts', 'silverpond-entry.spec.ts'], workers: 1, timeout: 90_000,
    outputDir: '../../test-results/release-build', reporter: 'list',
    use: { baseURL: 'http://127.0.0.1:8031', screenshot: 'only-on-failure',
        launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } },
    webServer: { cwd: path.resolve(__dirname, '../..'),
        command: 'node_modules/.bin/vite preview --mode pilot --host 127.0.0.1 --port 8031 --strictPort',
        url: 'http://127.0.0.1:8031', reuseExistingServer: false, timeout: 90_000 },
});
