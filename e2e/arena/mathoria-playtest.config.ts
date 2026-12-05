import { defineConfig } from 'playwright/test';
import path from 'node:path';
export default defineConfig({
    testDir: '.', testMatch: 'mathoria-playtest.spec.ts', workers: 1, timeout: 120000,
    expect: { timeout: 20000 }, outputDir: '../../artifacts/mathoria-implementation/tests', reporter: 'list',
    use: { baseURL: 'http://127.0.0.1:8047', viewport: { width: 1280, height: 720 },
        screenshot: 'only-on-failure', trace: 'retain-on-failure',
        launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } },
    webServer: { cwd: path.resolve(__dirname, '../..'),
        command: 'node_modules/.bin/vite --config e2e/practice/choice-vite.config.ts --port 8047',
        url: 'http://127.0.0.1:8047', reuseExistingServer: true, timeout: 90000 },
});
