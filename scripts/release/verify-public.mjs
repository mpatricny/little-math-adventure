import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { repository, releaseVersion, git, sha256 } from './common.mjs';

/** Read the real public host, never the hosting dashboard or a local build. */
export async function inspectPublicRelease(origin, expected) {
    assert.match(expected.commit, /^[a-f0-9]{40}$/);
    assert.match(expected.version, /^pilot-\d+\.\d+\.\d+$/);
    const request = async (path, { versioned = true, bustCache = true } = {}) => {
        const url = new URL(path, origin);
        assert.equal(url.origin, new URL(origin).origin, 'Resource left the release origin');
        if (bustCache) url.searchParams.set('release-check', `${Date.now()}-${Math.random()}`);
        const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
        assert.equal(response.status, 200, `${path}: HTTP ${response.status}`);
        if (versioned) assert.equal(response.headers.get('x-cislokraj-release'), expected.version, `${path}: old release header`);
        const bytes = Buffer.from(await response.arrayBuffer());
        return { bytes, cacheControl: response.headers.get('cache-control') ?? '',
            workerVersion: response.headers.get('x-cislokraj-worker-version'),
            workerTag: response.headers.get('x-cislokraj-worker-tag') };
    };
    // An old version needs one small poll, not four full public downloads.
    const sourceFile = await request('/release-source.json');
    const [manifestFile, htmlFile, workerFile] = await Promise.all([
        request('/offline-manifest.json'), request('/hra/'), request('/offline-sw.js'),
    ]);
    for (const file of [sourceFile, manifestFile, htmlFile, workerFile]) {
        assert.match(file.cacheControl, /no-cache|no-store|must-revalidate/, 'Mutable entry point may retain an old release');
    }
    const source = JSON.parse(sourceFile.bytes), manifest = JSON.parse(manifestFile.bytes);
    assert.equal(source.repository, repository);
    assert.equal(source.version, expected.version);
    assert.equal(source.commit, expected.commit, 'Public source commit differs from the release');
    if (expected.runtimeMetadata || source.runtimeMetadata) {
        assert.match(sourceFile.workerVersion ?? '', /^[a-f0-9-]{36}$/, 'Missing hosting version ID');
        for (const file of [sourceFile, manifestFile, htmlFile, workerFile]) {
            assert.equal(file.workerVersion, sourceFile.workerVersion, 'Mixed hosting versions');
            assert.equal(file.workerTag, expected.version, 'Hosting version tag differs from release');
        }
    }
    assert.equal(source.manifestRevision, manifest.revision, 'Mixed source and asset manifest');
    if (expected.manifestRevision) assert.equal(manifest.revision, expected.manifestRevision, 'Different tested artifact');
    if (expected.workflow) assert.equal(source.workflow, expected.workflow, 'Different build workflow');
    const entryOf = file => file.bytes.toString().match(/src="([^"\s]*\/assets\/index-[^"\s]+\.js)"/)?.[1];
    const entry = entryOf(htmlFile);
    assert.ok(entry, 'Game HTML has no versioned entry module');
    const resource = manifest.resources?.find(resource => resource.url === entry);
    assert.ok(resource?.sha256, 'Entry module missing from the release manifest');
    // The host can switch release metadata while ordinary URLs still serve
    // the preceding HTML or a 404 for a boot import. Wait in the existing
    // propagation loop, before the independent browser + refresh checks.
    const bootImports = manifest.resources.filter(file =>
        /^\/assets\/(?:pilotScenes|FamilySaves)-[\w-]+\.js$/.test(file.url));
    const [normal] = await Promise.all([
        request('/hra/', { bustCache: false }),
        ...[resource, ...bootImports].map(async file => {
            const module = await request(file.url, { versioned: false, bustCache: false });
            assert.equal(module.bytes.length, file.bytes, `Truncated module ${file.url}`);
            assert.equal(sha256(module.bytes), file.sha256, `Module differs from manifest: ${file.url}`);
        }),
    ]);
    assert.equal(entryOf(normal), entry, 'Ordinary game URL still serves a different entry module');
    if (expected.runtimeMetadata || source.runtimeMetadata) {
        assert.equal(normal.workerVersion, sourceFile.workerVersion, 'Ordinary game URL still serves a different Worker');
        assert.equal(normal.workerTag, expected.version, 'Ordinary game URL has a different Worker tag');
    }
    return { checkedAt: new Date().toISOString(), origin, ...source, entry,
        entrySha256: resource.sha256, resources: manifest.resources.length, workerVersion: sourceFile.workerVersion };
}

export async function waitForPublicRelease(origin, expected, timeoutMs = 480_000, pollMs = 10_000) {
    const deadline = Date.now() + timeoutMs;
    let previous;
    do {
        try { return await inspectPublicRelease(origin, expected); }
        catch (error) {
            const reason = error.message.split('\n')[0];
            if (previous !== reason) console.log(`Waiting for ${expected.version}: ${reason}`);
            previous = reason;
            if (Date.now() >= deadline) throw error;
            await delay(Math.min(pollMs, deadline - Date.now()));
        }
    } while (true);
}

export async function smokePublicGame(origin, release, output, attempt = 1) {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
    const page = await context.newPage(), errors = [];
    const pending = new Map(), failed = [];
    let phase = 'first navigation';
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => pending.set(request, new URL(request.url()).pathname));
    page.on('requestfinished', request => pending.delete(request));
    page.on('requestfailed', request => {
        pending.delete(request);
        if (failed.length < 20) failed.push({ path: new URL(request.url()).pathname, error: request.failure()?.errorText });
    });
    // Anonymous test profile, no account, real saves or gameplay telemetry writes.
    await page.route('**/v1/analytics/config', route => route.fulfill({ json: { enabled: false } }));
    const responses = new Set();
    page.on('response', response => {
        const path = new URL(response.url()).pathname;
        if (path === release.entry && response.ok()) responses.add(path);
        if (path.startsWith('/assets/') && !response.ok()) errors.push(`${path}: HTTP ${response.status()}`);
    });
    const started = Date.now();
    try {
        await page.goto(new URL('/hra/', origin).href, { waitUntil: 'domcontentloaded' });
        phase = 'first menu';
        await page.locator('canvas[data-scene="MenuScene"]').waitFor({ state: 'visible', timeout: 60_000 });
        const firstStartMs = Date.now() - started;
        assert.ok(responses.has(release.entry), 'Browser did not load the expected entry module');
        assert.equal(await page.locator('#boot-error:visible').count(), 0);
        await page.evaluate(() => localStorage.setItem('release-smoke-marker', 'keep'));
        const refreshStart = Date.now();
        phase = 'normal refresh';
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.locator('canvas[data-scene="MenuScene"]').waitFor({ state: 'visible', timeout: 60_000 });
        assert.equal(await page.evaluate(() => localStorage.getItem('release-smoke-marker')), 'keep');
        assert.equal(await page.locator('#boot-error:visible').count(), 0);
        const source = await page.evaluate(async () => (await fetch('/release-source.json', { cache: 'no-store' })).json());
        assert.equal(source.commit, release.commit);
        assert.equal(source.version, release.version);
        assert.deepEqual(errors, [], 'Browser errors');
        await page.screenshot({ path: `${output}/menu-public.png` });
        return { firstStartMs, refreshMs: Date.now() - refreshStart, normalRefresh: true, storagePreserved: true, errors };
    } catch (error) {
        error.diagnostics = { phase, errors: [...errors], failed, pending: [...pending.values()].slice(0,20),
            page: await Promise.race([
                page.evaluate(() => ({ title: document.title, text: document.body.innerText.slice(0,2000),
                    scenes: [...document.querySelectorAll('canvas')].map(canvas => canvas.dataset.scene) })),
                delay(3000).then(() => ({ unavailable: true })),
            ]).catch(() => ({ unavailable: true })) };
        console.error(`Public browser attempt ${attempt}: ${JSON.stringify(error.diagnostics)}`);
        await page.screenshot({ path: `${output}/failed-public-${attempt}.png`, timeout: 5000 }).catch(() => undefined);
        throw error;
    } finally { await context.close(); await browser.close(); }
}

/** One fresh readiness probe after a timeout; never retry a JS/source assertion. */
export async function checkBrowserReadiness(probe, retryDelayMs = 5000) {
    const attempts = [];
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const browser = await probe(attempt);
            attempts.push({ attempt, status: 'passed' });
            return { browser, attempts };
        } catch (error) {
            attempts.push({ attempt, status: 'failed', error: error.message, diagnostics: error.diagnostics });
            if (error.name !== 'TimeoutError' || error.diagnostics?.errors?.length || attempt === 2) {
                error.browserAttempts = attempts;
                throw error;
            }
            console.log('Public startup timed out; keeping diagnostics and checking once in a fresh browser');
            await delay(retryDelayMs);
        }
    }
}

async function main() {
    const { values } = parseArgs({ options: {
        version: { type: 'string' }, commit: { type: 'string' }, receipt: { type: 'string' },
        origin: { type: 'string', default: 'https://cislokraj.cz' },
        'timeout-ms': { type: 'string', default: '480000' }, output: { type: 'string', default: 'artifacts/release-public' },
    } });
    const expected = values.receipt ? JSON.parse(readFileSync(values.receipt, 'utf8'))
        : { version: values.version ?? releaseVersion(), commit: values.commit ?? git('rev-parse', 'HEAD') };
    const timeoutMs = Number(values['timeout-ms']);
    assert.ok(Number.isFinite(timeoutMs) && timeoutMs >= 0 && timeoutMs <= 900_000, 'Invalid verification timeout');
    mkdirSync(values.output, { recursive: true });
    const report = { expected, startedAt: new Date().toISOString(), status: 'failed' };
    try {
        report.public = await waitForPublicRelease(values.origin, expected, timeoutMs);
        const checked = await checkBrowserReadiness(async attempt => {
            if (attempt > 1) await inspectPublicRelease(values.origin, expected);
            return smokePublicGame(values.origin, report.public, values.output, attempt);
        });
        report.browser = checked.browser;
        report.browserAttempts = checked.attempts;
        // A deployment changing during the browser check cannot be reported as verified.
        await inspectPublicRelease(values.origin, expected);
        report.status = 'passed';
        console.log(`LIVE ${expected.version} ${expected.commit}: public source, asset hash, menu and normal refresh verified`);
    } catch (error) {
        report.error = error.message; report.browserAttempts = error.browserAttempts;
        process.exitCode = 1; console.error(error.message);
    }
    finally {
        report.finishedAt = new Date().toISOString();
        writeFileSync(`${values.output}/verification.json`, JSON.stringify(report, null, 2) + '\n');
        if (process.env.GITHUB_STEP_SUMMARY) {
            const text = `## Public release verification\n\n${report.status === 'passed' ? '✅' : '❌'} ${expected.version} — \`${expected.commit}\`\n\n[Open the game](${values.origin}/hra/)\n`;
            writeFileSync(process.env.GITHUB_STEP_SUMMARY, text, { flag: 'a' });
        }
    }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
