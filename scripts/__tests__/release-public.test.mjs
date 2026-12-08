import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { sha256, repository } from '../release/common.mjs';
import { inspectPublicRelease, waitForPublicRelease } from '../release/verify-public.mjs';

const expected = { version: 'pilot-0.1.22', commit: 'a'.repeat(40), repository,
    manifestRevision: 'verified-fixture', workflow: 'https://github.com/example/run/1', runtimeMetadata: true };
const workerVersion = '11111111-2222-4333-8444-555555555555';
const entry = '/assets/index-fixture.js', code = Buffer.from('export const release = 22;');
let server, origin, fault;
before(async () => {
    server = createServer((request, response) => {
        const path = new URL(request.url, 'http://localhost').pathname;
        response.setHeader('X-Cislokraj-Release', fault === 'old-header' ? 'pilot-0.1.21' : expected.version);
        response.setHeader('X-Cislokraj-Worker-Version', fault === 'mixed-worker' && path === '/hra/' ? '66666666-2222-4333-8444-555555555555' : workerVersion);
        response.setHeader('X-Cislokraj-Worker-Tag', expected.version);
        response.setHeader('Cache-Control', fault === 'stale-cache' ? 'max-age=3600' : 'no-store');
        if (path === '/release-source.json') return response.end(JSON.stringify({ ...expected,
            commit: fault === 'wrong-commit' ? 'b'.repeat(40) : expected.commit }));
        if (path === '/offline-manifest.json') return response.end(JSON.stringify({
            revision: fault === 'mixed-manifest' ? 'old' : expected.manifestRevision,
            resources: [{ url: entry, bytes: code.length, sha256: sha256(code) }],
        }));
        if (path === '/hra/') return response.end(`<html><script type="module" src="${entry}"></script></html>`);
        if (path === '/offline-sw.js') return response.end('// fixture service worker');
        if (path === entry) {
            // Versioned assets bypass the Worker; verify their bytes, not a header.
            response.removeHeader('X-Cislokraj-Release');
            return response.end(fault === 'corrupt-module' ? code.toString().replace('22', '21') : code);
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
for (const scenario of ['old-header', 'wrong-commit', 'mixed-manifest', 'corrupt-module', 'mixed-worker', 'stale-cache']) {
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
