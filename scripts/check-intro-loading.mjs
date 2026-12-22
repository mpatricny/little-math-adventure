import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import introFilm from '../src/data/intro-film.json' with { type: 'json' };
import forestFilm from '../src/data/forest-film.json' with { type: 'json' };

// One isolated release smoke: new game -> film -> crash site -> offline save.
// Server-side throttling covers worker fetches as well as page requests.
const root = path.resolve('dist/pilot');
const rate = Number(process.env.INTRO_QA_MIB_PER_SECOND || 2) * 1024 * 1024;
const fault = '/assets/library/originals/1e500396-3794da21.webp';
const requests = [];
let nextChunk = 0, interrupted = false;
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
    '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wav': 'audio/wav',
    '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.ogg': 'audio/ogg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    requests.push({ path: url.pathname, cache: req.headers['cache-control'] ?? '', at: Date.now() });
    if (/^\/(api|v1)\//.test(url.pathname)) {
        res.writeHead(req.method === 'GET' ? 401 : 503, { 'Content-Type': 'application/json' });
        res.end('{}'); return; // QA never writes to production or uses real saves.
    }
    if (url.pathname === '/index.html') { res.writeHead(307, { Location: '/' }); res.end(); return; }
    const resource = url.pathname === '/hra/' ? '/index.html' : url.pathname.replace(/^\/hra\/assets\//, '/assets/');
    const file = path.resolve(root, '.' + decodeURIComponent(resource));
    if (req.method !== 'GET' || !file.startsWith(root + path.sep) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
    const body = readFileSync(file);
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] ?? 'application/octet-stream',
        'Cache-Control': 'public,max-age=3600', 'Content-Length': body.length });
    if (resource === fault && !interrupted) {
        interrupted = true; res.write(body.subarray(0, 256)); setTimeout(() => res.destroy(), 100); return;
    }
    let offset = 0;
    const chunk = () => {
        if (res.destroyed) return;
        const end = Math.min(offset + 64 * 1024, body.length);
        const at = Math.max(Date.now(), nextChunk);
        nextChunk = at + (end - offset) / rate * 1000;
        setTimeout(() => {
            if (res.destroyed) return;
            res.write(body.subarray(offset, end)); offset = end;
            if (offset === body.length) res.end(); else chunk();
        }, Math.max(0, at - Date.now()));
    };
    setTimeout(chunk, 60);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const initialRenderer = process.env.INTRO_QA_RENDERER === 'webgl' ? 'webgl' : 'canvas';
const out = 'artifacts/intro-loading' + (initialRenderer === 'webgl' ? '/webgl' : ''); mkdirSync(out, { recursive: true });
let browser, page;
try {
    browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => { errors.push(error.message); console.error('page-error', error.stack); });
    page.on('console', message => { if (/Failed to process file|Texture key already in use/.test(message.text())) { errors.push(message.text()); console.error('asset-error', message.text()); } });
    await page.addInitScript(url => {
        window.addEventListener('cislokraj-download-progress', event => { window.introQAStatus = event.detail; });
        // Phaser's video is used as a texture and never enters the DOM.
        const play = HTMLVideoElement.prototype.play;
        HTMLVideoElement.prototype.play = function () {
            if (this.src.endsWith(url)) {
                this.addEventListener('ended', () => { window.introEnded = this.currentTime; }, { once: true });
            }
            return play.call(this);
        };
    }, introFilm.video);
    const scene = key => page.locator(`canvas[data-scene="${key}"]`).waitFor({ timeout: 60_000 });
    const tap = async (x, y) => {
        const bounds = await page.locator('canvas').boundingBox();
        // Give Phaser an update with the new pointer position, and another
        // after the selection has enabled the next control.
        await page.mouse.move(bounds.x + x * bounds.width / 1280, bounds.y + y * bounds.height / 720);
        await page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
        await page.mouse.down(); await page.waitForTimeout(68); await page.mouse.up();
        await page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
    };
    await page.goto(origin + '/hra/' + (initialRenderer === 'canvas' ? '?renderer=canvas' : ''), { waitUntil: 'domcontentloaded' });
    await scene('MenuScene');
    assert.equal(interrupted, false, 'crash-site media must not block the initial menu');
    await tap(640, 390); await scene('CharacterSelectNewScene');
    await page.locator('input').fill('Intro QA');
    await tap(640, 662);
    const wardrobe = page.frameLocator('#characterWardrobe');
    await wardrobe.locator('[data-key="characterType"][data-index="1"]').click({ timeout: 60000 });
    await wardrobe.locator('[data-key="hair"][data-index="4"]').click();
    await wardrobe.locator('[data-key="go"]').click();
    console.log(JSON.stringify({ stage: 'wardrobe' }));
    await scene('BandSelectScene');
    await tap(164, 343); await page.waitForTimeout(217); await tap(640, 630); await scene('ComicScene');
    console.log(JSON.stringify({ stage: 'film', initialRenderer, throttledBytesPerSecond: rate }));
    await scene('CrashSiteScene');
    assert.ok(await page.evaluate(() => window.introEnded > 36), 'The complete opening movie must reach the crash site');
    const entered = Date.now();
    await page.waitForTimeout(700); // Finish the existing camera fade before visual review.
    await page.screenshot({ path: out + '/crash-desktop.png' });
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.screenshot({ path: out + '/crash-tablet.png' });
    assert.equal(interrupted, true);
    const retries = requests.filter(r => r.path === fault);
    assert.ok(retries.some(r => r.cache === 'no-cache'), 'interrupted body needs an uncached recovery');
    assert.ok(retries[0].at < entered, 'crash-site download must start before entering the scene');
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ stage: 'crash-site', recovered: true, pageErrors: errors }));
    // At 2 MiB/s the full offline package already takes over two minutes.
    // Budget the remaining transfer plus request latency, separately from the intro deadline.
    const remaining = await page.evaluate(() => {
        const status = window.introQAStatus;
        return status ? status.totalBytes - status.completedBytes : 0;
    });
    await page.waitForFunction(() => window.introQAStatus?.ready, null, {
        timeout: Math.max(90_000, Math.ceil(remaining / rate * 1000) + 35_000),
    });
    const save = await page.evaluate(() => localStorage.getItem('littleMathAdventure_slot_0'));
    assert.ok(save?.includes('Intro QA'));
    assert.equal(JSON.parse(save).player.heroLook.characterType,'boy_knight');
    assert.equal(JSON.parse(save).player.heroLook.hair,4);
    // Closing a tab checkpoints foreground play time. Validate those counters
    // separately so every non-clock field, including the outfit, stays exact.
    const checkSave = async () => {
        const original = JSON.parse(save);
        const actual = await page.evaluate(() => JSON.parse(localStorage.getItem('littleMathAdventure_slot_0')));
        assert.ok(actual.timestamp >= original.timestamp && actual.timestamp <= Date.now() + 100);
        const days = original.player.playTime.days;
        const updated = actual.player.playTime.days;
        let extra = 0;
        for (const day of new Set([...Object.keys(days), ...Object.keys(updated)])) {
            const delta = updated[day] - (days[day] ?? 0);
            assert.ok(Number.isFinite(delta) && delta >= 0, 'play time must never regress');
            extra += delta;
        }
        assert.ok(extra <= Date.now() - original.timestamp + 10000, 'at most elapsed time and pending checkpoint');
        actual.timestamp = original.timestamp;
        actual.player.playTime.days = days;
        assert.deepEqual(actual, original);
        assert.equal(await page.evaluate(() => localStorage.getItem('littleMathAdventure_slot_1')), null);
    };
    const before = requests.length;
    const offlineRequests = () => requests.slice(before).filter(r => /\/assets\//.test(r.path));
    await context.setOffline(true); await page.reload({ waitUntil: 'domcontentloaded' });
    await scene('MenuScene');
    const filmStatus = await page.evaluate(async urls => Promise.all(urls.map(async url => {
        const response = await fetch(url, { headers: { Range: 'bytes=0-63' } });
        return [response.status, (await response.arrayBuffer()).byteLength];
    })), [...Object.values(introFilm), ...Object.values(forestFilm)]);
    for (const status of filmStatus) assert.deepEqual(status, [206, 64], 'Film media available offline with range support');
    // A draft made offline must open the lazy wardrobe and cancel without writing a profile.
    await tap(640, 390); await scene('CharacterSelectNewScene');
    await page.locator('#characterNameInput').fill('Návrat');
    await tap(640, 662);
    await wardrobe.locator('[data-key="color"][data-index="3"]').click();
    await wardrobe.locator('[data-key="back"]').click();
    await page.locator('#characterWardrobe').waitFor({ state: 'detached' });
    await tap(120, 632); await scene('MenuNewScene');
    await checkSave();
    assert.ok(await page.evaluate(() => document.fonts.check('bold 24px Gelasio')), 'MathBoard font available offline');
    assert.deepEqual(offlineRequests(), []);
    console.log(JSON.stringify({ stage: 'offline-wardrobe-cancel', savePreserved: true }));
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Enter');
    await scene('TownScene'); // The current save-resume policy starts this new profile in Mathoria.
    await page.waitForTimeout(700);
    await page.screenshot({ path: out + '/save-offline-tablet.png' });
    assert.deepEqual(errors, []);
    await checkSave();
    assert.deepEqual(offlineRequests(), []);
    console.log(JSON.stringify({ stage: 'offline-save-reload', savePreserved: true, networkAssetRequests: 0 }));
    // The same verified files must also render in production's default WebGL mode.
    await page.goto(origin + '/hra/', { waitUntil: 'domcontentloaded' });
    await scene('MenuScene'); await tap(640, 280); await scene('MenuNewScene');
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Enter');
    await scene('TownScene'); await page.waitForTimeout(700);
    await page.screenshot({ path: out + '/save-offline-webgl-tablet.png' });
    await checkSave();
    assert.deepEqual(errors, []);
    assert.deepEqual(offlineRequests(), []);
    console.log(JSON.stringify({ stage: 'offline-webgl-save-reload', networkAssetRequests: 0 }));
} catch (error) {
    if (page && !page.isClosed()) {
        console.error('failure-state', await page.evaluate(() => ({ scene: document.querySelector('canvas')?.dataset.scene,
            status: window.introQAStatus && { ready: window.introQAStatus.ready, cached: window.introQAStatus.cached.length,
                storageError: window.introQAStatus.storageError, revision: window.introQAStatus.revision } })));
        await page.screenshot({ path: out + '/failure.png' });
    }
    throw error;
} finally {
    await browser?.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
}
