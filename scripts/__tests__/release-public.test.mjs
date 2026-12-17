import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { sha256, repository } from '../release/common.mjs';
import { inspectPublicRelease, waitForPublicRelease, checkBrowserReadiness } from '../release/verify-public.mjs';

const expected = { version: 'pilot-0.1.22', commit: 'a'.repeat(40), repository,
    manifestRevision: 'verified-fixture', workflow: 'https://github.com/example/run/1', runtimeMetadata: true };
const workerVersion = '11111111-2222-4333-8444-555555555555';
const entry = '/assets/index-fixture.js', code = Buffer.from('export const release = 22;');
const scenes = '/assets/pilotScenes-some_hash-1.js', sync = '/assets/FamilySaves-fixture.js';
let server, origin, fault;
before(async () => {
    server = createServer((request, response) => {
        const { pathname: path, search } = new URL(request.url, 'http://localhost');
        response.setHeader('X-Cislokraj-Release', fault === 'old-header' ? 'pilot-0.1.21' : expected.version);
        response.setHeader('X-Cislokraj-Worker-Version', fault === 'mixed-worker' && path === '/hra/' ? '66666666-2222-4333-8444-555555555555' : workerVersion);
        response.setHeader('X-Cislokraj-Worker-Tag', expected.version);
        response.setHeader('Cache-Control', fault === 'stale-cache' ? 'max-age=3600' : 'no-store');
        if (path === '/release-source.json') return response.end(JSON.stringify({ ...expected,
            commit: fault === 'wrong-commit' ? 'b'.repeat(40) : expected.commit }));
        if (path === '/offline-manifest.json') return response.end(JSON.stringify({
            revision: fault === 'mixed-manifest' ? 'old' : expected.manifestRevision,
            resources: [entry, scenes, sync].map(url => ({ url, bytes: code.length, sha256: sha256(code) })),
        }));
        if (!search && path === '/hra/' && fault === 'old-normal-page') {
            return response.end('<html><script type="module" src="/assets/index-previous.js"></script></html>');
        }
        if (path === '/hra/') return response.end(`<html><script type="module" src="${entry}"></script></html>`);
        if (path === '/offline-sw.js') return response.end('// fixture service worker');
        if (!search && path === scenes && fault === 'missing-scenes') {
            response.writeHead(404); return response.end();
        }
        if ([entry, scenes, sync].includes(path)) {
            // Versioned assets bypass the Worker; verify their bytes, not a header.
            response.removeHeader('X-Cislokraj-Release');
            const stale = (path === entry && fault === 'corrupt-module')
                || (!search && path === sync && fault === 'old-normal-sync');
            return response.end(stale ? code.toString().replace('22', '21') : code);
        }
        response.writeHead(404); response.end();
    });
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    origin = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); });

test('public verification proves source, artifact bytes, cache policy and running Worker version', async () => {
    fault = null;
    const result = await inspectPublicRelease(origin, expected);
    assert.equal(result.commit, expected.commit);
    assert.equal(result.entrySha256, sha256(code));
    assert.equal(result.workerVersion, workerVersion);
});
for (const scenario of ['old-header', 'wrong-commit', 'mixed-manifest', 'corrupt-module', 'mixed-worker', 'stale-cache',
    'old-normal-page', 'missing-scenes', 'old-normal-sync']) {
    test(`rejects ${scenario} instead of declaring the release live`, async () => {
        fault = scenario;
        await assert.rejects(inspectPublicRelease(origin, expected));
    });
}
test('waits for propagation but stops at a bounded deadline', async () => {
    fault = 'old-header';
    await assert.rejects(waitForPublicRelease(origin, expected, 10, 5));
    const timer = setTimeout(() => { fault = null; }, 25);
    try { assert.equal((await waitForPublicRelease(origin, expected, 1000, 20)).commit, expected.commit); }
    finally { clearTimeout(timer); }
});

test('a transient startup timeout keeps its evidence and requires a fresh successful probe', async () => {
    let calls = 0;
    const failure = Object.assign(new Error('menu timeout'), { name: 'TimeoutError', diagnostics: { phase: 'first menu', errors: [] } });
    const result = await checkBrowserReadiness(async () => {
        if (++calls === 1) throw failure;
        return { normalRefresh: true, storagePreserved: true };
    }, 0);
    assert.equal(calls, 2);
    assert.deepEqual(result.attempts.map(x => x.status), ['failed', 'passed']);
    assert.equal(result.attempts[0].diagnostics.phase, 'first menu');
    assert.equal(result.browser.normalRefresh, true);
});

test('persistent startup failure stops after two attempts', async () => {
    let calls = 0;
    await assert.rejects(checkBrowserReadiness(async () => {
        calls++;
        throw Object.assign(new Error('menu timeout'), { name: 'TimeoutError' });
    }, 0), error => error.browserAttempts.length === 2);
    assert.equal(calls, 2);
});

test('source assertions and JavaScript failures are not retried', async () => {
    for (const failure of [new Error('wrong source'), Object.assign(new Error('menu timeout'), {
        name: 'TimeoutError', diagnostics: { errors: ['uncaught game error'] },
    })]) {
        let calls = 0;
        await assert.rejects(checkBrowserReadiness(async () => { calls++; throw failure; }, 0));
        assert.equal(calls, 1);
    }
});
