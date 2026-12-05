import { defineConfig } from 'playwright/test';
import arenaConfig from '../arena/playwright.config';
export default defineConfig({
    ...arenaConfig, testDir: '.', testMatch: '*.spec.ts', timeout: 120_000,
    use: { ...arenaConfig.use, hasTouch: true, trace: 'off', launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] } },
    outputDir: '../../test-results/learning',
    webServer: [
        ...[arenaConfig.webServer!].flat(),
        // comparison-coop.spec.ts pairs a phone controller with the game through the local relay.
        { command: 'REMOTE_RELAY_PORT=8876 node ../../scripts/remote-relay.mjs', url: 'http://127.0.0.1:8876/health', reuseExistingServer: true },
    ],
});
