import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

// Read-only incident probe. This never publishes, signs in or loads real saves.
const output = 'artifacts/public-startup';
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
const page = await context.newPage();
const report = { startedAt: new Date().toISOString(), errors: [], console: [], responses: [], failed: [] };
const pending = new Map();
const path = url => { const u = new URL(url); return u.origin + u.pathname; };
page.on('pageerror', error => report.errors.push(error.message));
page.on('console', message => {
    if (['error', 'warning'].includes(message.type()) && report.console.length < 20) report.console.push(message.text().slice(0,1000));
});
page.on('request', request => pending.set(request, path(request.url())));
page.on('requestfinished', request => pending.delete(request));
page.on('requestfailed', request => {
    pending.delete(request);
    report.failed.push({ path: path(request.url()), error: request.failure()?.errorText });
});
page.on('response', response => {
    if (!response.ok()) report.responses.push({ path: path(response.url()), status: response.status() });
});
await page.route('**/v1/analytics/config', route => route.fulfill({ json: { enabled: false } }));
try {
    const navigation = await page.goto('https://cislokraj.cz/hra/', { waitUntil: 'domcontentloaded' });
    report.navigation = { status: navigation.status(), release: navigation.headers()['x-cislokraj-release'] };
    await page.locator('canvas[data-scene="MenuScene"]').waitFor({ state: 'visible', timeout: 60_000 });
    report.status = 'passed';
} catch (error) {
    report.status = 'failed'; report.error = error.message; process.exitCode = 1;
} finally {
    report.pending = [...pending.values()].slice(0,30);
    report.page = await page.evaluate(() => ({
        title: document.title, text: document.body.innerText.slice(0,2000),
        canvases: [...document.querySelectorAll('canvas')].map(c => ({ scene: c.dataset.scene, width: c.width, height: c.height })),
    })).catch(error => ({ error: error.message }));
    report.finishedAt = new Date().toISOString();
    console.log(JSON.stringify(report, null, 2));
    writeFileSync(`${output}/diagnostic.json`, JSON.stringify(report, null, 2));
    await page.screenshot({ path: `${output}/page.png`, timeout: 5000 }).catch(() => undefined);
    await context.close(); await browser.close();
}
