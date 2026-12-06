import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import ts from 'typescript';
import { installOfflineWorker } from '../src/loading/offline-worker.mjs';

// Real Chromium controllers; tiny game documents run the exact released and
// current clients. The fixture never contacts a production game or API.
const previousRef = 'a96ee199ca16b42baf5d7ead725854303f3c38ea';
const previousSource = file => execFileSync('git', ['show', `${previousRef}:${file}`], { cwd: new URL('..', import.meta.url) });
const legacyWorker = await import('data:text/javascript;base64,' + previousSource('src/loading/offline-worker.mjs').toString('base64'));
const legacyClient = previousSource('src/loading/OfflineClient.ts').toString();
const currentClient = readFileSync(new URL('../src/loading/OfflineClient.ts', import.meta.url), 'utf8');
const cachePrefix = 'cislokraj-game-%2Fhra%2F-';

function release(revision, worker, clientSource, legacy = false, previousManifest) {
    const entry = `/assets/${revision}.js`;
    const entryProgram = ts.transpileModule(clientSource.replace('import.meta.env.PROD', 'true'), {
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const files = {
        '/index.html': `<!doctype html><meta charset="utf-8"><button>Start</button><script type="module" src="${entry}"></script>`,
        [entry]: entryProgram + `
            window.build = '${revision}';
            window.state = 'menu';
            window.boots = Number(sessionStorage.getItem('fixture-boots') ?? 0) + 1;
            sessionStorage.setItem('fixture-boots', window.boots);
            let client = new OfflineClient(status => { window.statusSnapshot = status; }, () => {}, () => window.state === 'menu');
            document.querySelector('button').onclick = () => {
                ${legacy ? 'void client.start()' : 'client.allowInstallation()'};
                client.prioritize(['/assets/version.json']);
            };
            ${legacy ? '' : 'void client.start();'}
            window.pausePreload = () => client.destroy();
            window.returnToMenu = () => { window.state = 'menu'; client.safePoint?.(); };
        `,
        '/assets/version.json': JSON.stringify({ revision }),
        '/assets/lazy.json': '{"identical":true}',
        ...(legacy ? { '/assets/legacy-only.json': '{"legacy":true}' } : {}),
    };
    const manifest = { version: 1, revision, entry, shell: ['/index.html', entry], resources: Object.entries(files).map(([url, body]) => ({
        url, bytes: Buffer.byteLength(body), sha256: createHash('sha256').update(body).digest('hex'),
    })) };
    files['/offline-manifest.json'] = JSON.stringify(manifest);
    files['/offline-sw.js'] = `(${worker.toString()})(self, ${JSON.stringify(manifest)}, ${JSON.stringify(previousManifest)});`;
    return { files, revision, manifest };
}

const legacy = release('released-018', legacyWorker.installOfflineWorker, legacyClient, true);
const next = release('fixed-019', installOfflineWorker, currentClient, false, legacy.manifest);
const latest = release('fixed-020', installOfflineWorker, currentClient, false, legacy.manifest);
let serving = legacy;
let interrupt = false;
let interruptedRequests = 0;
const server = createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname === '/api/fixture-sign-in') {
        response.writeHead(200, { 'Set-Cookie': 'fixture_session=authenticated; HttpOnly; SameSite=Lax; Path=/', 'Cache-Control': 'no-store' }).end();
        return;
    }
    if (url.pathname === '/api/fixture-session') {
        response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        response.end(JSON.stringify({ authenticated: request.headers.cookie?.includes('fixture_session=authenticated') ?? false }));
        return;
    }
    const resource = url.pathname === '/hra/' ? '/index.html' : url.pathname;
    const body = serving.files[resource];
    if (interrupt && resource === '/assets/version.json') {
        interruptedRequests++;
        // Both normal and retry downloads get incomplete bodies.
        response.writeHead(200, { 'Content-Length': Buffer.byteLength(body), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        response.flushHeaders();
        response.write(body.slice(0, 3), () => response.destroy());
        return;
    }
    const type = resource.endsWith('.html') ? 'text/html' : resource.endsWith('.js') ? 'text/javascript' : 'application/json';
    response.writeHead(body ? 200 : 404, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    response.end(body);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const gameUrl = `http://127.0.0.1:${server.address().port}/hra/?renderer=canvas`;

async function until(read, predicate, failure) {
    const end = Date.now() + 15_000;
    let value;
    do {
        value = await read();
        if (predicate(value)) return;
        await delay(50);
    } while (Date.now() < end);
    assert.fail(`${failure}: ${JSON.stringify(value)}`);
}

async function readRelease(page) {
    return page.evaluate(async () => ({
        boot: window.build, scene: window.state, boots: window.boots,
        manifest: (await (await fetch('/offline-manifest.json')).json()).revision,
        catalog: (await (await fetch('/assets/version.json')).json()).revision,
    }));
}

async function saveFixture(page, write) {
    return page.evaluate(async write => {
        const localKey = 'littleMathAdventure_slot_0';
        if (write) {
            localStorage.setItem(localKey, JSON.stringify({ player: { name: 'Offline QA', coins: 23 } }));
            await fetch('/api/fixture-sign-in');
        }
        const record = await new Promise((resolve, reject) => {
            const open = indexedDB.open('offline-upgrade-save-fixture', 1);
            open.onupgradeneeded = () => open.result.createObjectStore('progress');
            open.onerror = () => reject(open.error);
            open.onsuccess = () => {
                const db = open.result;
                const tx = db.transaction('progress', write ? 'readwrite' : 'readonly');
                const store = tx.objectStore('progress');
                if (write) store.put({ completed: 2 }, 'practice');
                const read = store.get('practice');
                tx.oncomplete = () => { db.close(); resolve(read.result); };
                tx.onerror = () => { db.close(); reject(tx.error); };
            };
        });
        return { local: JSON.parse(localStorage.getItem(localKey)), record,
            session: await fetch('/api/fixture-session').then(response => response.json()) };
    }, write);
}

let browser;
try {
    browser = await chromium.launch();
    const context = await browser.newContext();
    const battle = await context.newPage();
    await battle.goto(gameUrl);
    await battle.getByRole('button').click();
    await battle.waitForFunction(() => window.statusSnapshot?.ready === true);
    await battle.evaluate(() => { window.state = 'battle'; });
    const save = await saveFixture(battle, true);
    assert.deepEqual(save, { local: { player: { name: 'Offline QA', coins: 23 } }, record: { completed: 2 }, session: { authenticated: true } });

    const puzzle = await context.newPage();
    await puzzle.goto(gameUrl);
    await puzzle.getByRole('button').click();
    await puzzle.waitForFunction(() => window.statusSnapshot?.ready === true);
    await puzzle.evaluate(() => { window.state = 'puzzle'; });

    // Simulate a first-install cache that lacks one lazily used resource.
    await Promise.all([battle, puzzle].map(page => page.evaluate(() => window.pausePreload())));
    await battle.evaluate(async name => {
        const cache = await caches.open(name);
        await cache.delete('/assets/lazy.json');
    }, cachePrefix + legacy.revision);
    serving = next;
    interrupt = true;
    const launch = await context.newPage();
    // Legacy tabs have no handshake for requesting or applying a release.
    // A real navigation is enough for the browser to look for the new worker.
    await launch.goto(gameUrl);
    await until(() => interruptedRequests, count => count >= 2, 'normal navigation did not try the new worker');
    await until(() => launch.evaluate(async name => !(await caches.keys()).includes(name), cachePrefix + next.revision),
        Boolean, 'partial update cache survived a truncated download');
    assert.deepEqual(await readRelease(battle), { boot: legacy.revision, scene: 'battle', boots: 1, manifest: legacy.revision, catalog: legacy.revision });
    await context.setOffline(true);
    await launch.reload();
    assert.equal((await readRelease(launch)).boot, legacy.revision);
    await context.setOffline(false);

    interrupt = false;
    const controllerChanges = page => page.evaluate(() => {
        window.controllerChanges = 0;
        navigator.serviceWorker.addEventListener('controllerchange', () => window.controllerChanges++);
    });
    await Promise.all([controllerChanges(battle), controllerChanges(puzzle)]);
    await launch.reload();
    await battle.waitForFunction(() => window.controllerChanges > 0);
    await puzzle.waitForFunction(() => window.controllerChanges > 0);
    await launch.reload();
    assert.deepEqual(await readRelease(launch), { boot: next.revision, scene: 'menu', boots: 4, manifest: next.revision, catalog: next.revision });
    assert.deepEqual(await saveFixture(launch, false), save);
    assert.deepEqual(await readRelease(puzzle), { boot: legacy.revision, scene: 'puzzle', boots: 1, manifest: legacy.revision, catalog: legacy.revision });
    assert.equal(await puzzle.evaluate(async () => (await (await fetch('/assets/legacy-only.json')).json()).legacy), true);
    assert.equal(await puzzle.evaluate(async name => Boolean(await (await caches.open(name)).match('/assets/lazy.json')),
        cachePrefix + legacy.revision), false);
    await context.setOffline(true);
    assert.equal(await puzzle.evaluate(async () => (await (await fetch('/assets/lazy.json')).json()).identical), true);

    // Another deployment must preserve even the earlier of two live versions.
    await launch.evaluate(() => { window.state = 'trial'; });
    serving = latest;
    await context.setOffline(false);
    await launch.waitForFunction(revision => window.statusSnapshot?.availableRevision === revision, latest.revision);
    assert.deepEqual(await readRelease(launch), { boot: next.revision, scene: 'trial', boots: 4, manifest: next.revision, catalog: next.revision });
    const session = await context.newCDPSession(launch);
    await session.send('ServiceWorker.enable');
    await session.send('ServiceWorker.stopAllWorkers');
    await context.setOffline(true);
    assert.deepEqual(await readRelease(battle), { boot: legacy.revision, scene: 'battle', boots: 1, manifest: legacy.revision, catalog: legacy.revision });
    assert.equal((await readRelease(launch)).catalog, next.revision);
    await context.setOffline(false);
    await launch.bringToFront();
    // Simulate a reload that reached the stale document again. The marker
    // must prevent another attempt for the same target in this tab.
    await launch.evaluate(revision => {
        sessionStorage.setItem('cislokraj-offline-update-attempt', revision);
        window.returnToMenu();
    }, latest.revision);
    assert.equal(await launch.evaluate(() => window.boots), 4);
    await launch.evaluate(() => {
        sessionStorage.removeItem('cislokraj-offline-update-attempt');
        window.returnToMenu();
    });
    await launch.waitForFunction(revision => window.build === revision, latest.revision);
    for (let i = 0; i < 5; i++) {
        await launch.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        assert.equal(await launch.evaluate(() => window.boots), 5);
    }
    assert.deepEqual(await saveFixture(launch, false), save);
    assert.equal((await readRelease(puzzle)).catalog, legacy.revision);

    // A deployment between the first manifest read and worker registration
    // must not claim a document launched from another release.
    const newContext = await browser.newContext();
    const first = await newContext.newPage();
    serving = next;
    const manifestRequest = first.waitForResponse('**/offline-manifest.json');
    await first.goto(gameUrl);
    await (await manifestRequest).finished();
    serving = latest;
    await first.evaluate(() => { window.state = 'battle'; });
    await first.getByRole('button').click();
    await until(() => first.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state),
        value => value === 'activated', 'race worker did not activate');
    assert.equal(await first.evaluate(() => navigator.serviceWorker.controller), null);
    assert.equal(await first.evaluate(() => window.build), next.revision);
    assert.equal(await first.evaluate(() => window.state), 'battle');
    await first.reload();
    assert.equal((await readRelease(first)).boot, latest.revision);
    console.log('Legacy handoff, partial legacy cache, first-install race, three live releases, safe reload, offline recovery and saved data passed.');
} finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
}
