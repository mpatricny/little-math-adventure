import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { transform } from 'esbuild';
import { chromium } from 'playwright';
import { installOfflineWorker } from '../../src/loading/offline-worker.mjs';

// Dedicated browser check: real lifecycle, CacheStorage and HTTP; no player data.
test('one ordinary refresh updates an existing cache and preserves local progress', { timeout: 60_000 }, async () => {
    const client = await transform(await readFile(new URL('../../src/loading/OfflineClient.ts', import.meta.url), 'utf8'),
        { loader: 'ts', format: 'esm', define: { 'import.meta.env.PROD': 'true' } });
    const hash = value => createHash('sha256').update(value).digest('hex');
    const releases = [1, 2].map(version => {
        const files = new Map([
            ['/index.html', `<!doctype html><body><div id="version"></div><script type="module" src="/assets/entry-${version}.js"></script></body>`],
            ['/assets/offline-client.js', client.code],
            [`/assets/entry-${version}.js`, `import { OfflineClient } from '/assets/offline-client.js';
                document.querySelector('#version').textContent = '${version}';
                const offline = new OfflineClient(() => {}, () => {}, () => true);
                await offline.start(); offline.allowInstallation();`],
        ]);
        const resources = [...files].map(([url, contents]) => ({ url, bytes: Buffer.byteLength(contents), sha256: hash(contents) }));
        const manifest = { revision: hash(JSON.stringify(resources)).slice(0, 24),
            entry: `/assets/entry-${version}.js`, shell: [...files.keys()], resources };
        return { files, manifest, worker: `(${installOfflineWorker.toString()})(self, ${JSON.stringify(manifest)});` };
    });
    let serving = releases[0];
    const server = createServer((request, response) => {
        const path = new URL(request.url, 'http://localhost').pathname;
        const body = path === '/offline-sw.js' ? serving.worker : path === '/offline-manifest.json'
            ? JSON.stringify(serving.manifest) : serving.files.get(path === '/hra/' ? '/index.html' : path);
        response.writeHead(body === undefined ? 404 : 200, {
            'Content-Type': path.endsWith('.js') ? 'text/javascript' : path.endsWith('.json') ? 'application/json' : 'text/html',
            'Cache-Control': 'no-store', 'Service-Worker-Allowed': '/',
        });
        response.end(body ?? 'Not found');
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    let browser;
    try {
        browser = await chromium.launch({ headless: true });
        const context = await browser.newContext();
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(origin + '/hra/');
        await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
        await page.reload();
        await page.waitForFunction(() => !!navigator.serviceWorker.controller);
        await page.evaluate(() => localStorage.setItem('test-progress', 'keep'));
        assert.equal(await page.locator('#version').textContent(), '1');
        serving = releases[1];
        // The old worker initially answers this navigation. The production
        // OfflineClient must discover the update and reload at its safe point.
        await page.reload();
        await page.waitForFunction(() => document.querySelector('#version')?.textContent === '2', undefined, { timeout: 30_000 });
        assert.equal(await page.evaluate(() => localStorage.getItem('test-progress')), 'keep');
        assert.deepEqual(errors, []);
        await page.reload();
        assert.equal(await page.locator('#version').textContent(), '2');
        assert.equal(await page.evaluate(() => localStorage.getItem('test-progress')), 'keep');
    } finally {
        await browser?.close();
        server.closeAllConnections();
        await new Promise(resolve => server.close(resolve));
    }
});
