import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { repository, artifactName, sha256, checkReceipt, assertTagTarget, requireBuildEnvironment } from '../release/common.mjs';
import { downloadRelease } from '../release/download.mjs';

const commit = 'a'.repeat(40), version = 'pilot-0.1.20', bytes = Buffer.from('tested release');
const receipt = { repository, artifact: artifactName, commit, version, sha256: sha256(bytes) };
const releaseUrl = `https://github.com/${repository}/releases/download/${version}/`;
const remoteTag = `refs/tags/${version}`;
const published = { draft: false, tag_name: version, assets: ['release-receipt.json', artifactName]
    .map(name => ({ name, browser_download_url: releaseUrl + name })) };

function publicAssets(url) {
    if (url === releaseUrl + 'release-receipt.json') return Response.json(receipt);
    if (url === releaseUrl + artifactName) return new Response(bytes);
    throw new Error(`Unexpected URL: ${url}`);
}

test('the published release is verified before reading its public archive', async () => {
    const request = async url => {
        if (url.endsWith('/releases/tags/' + version)) return Response.json(published);
        if (url.endsWith('/git/ref/tags/' + version)) return Response.json({ object: { type: 'tag', sha: 'b'.repeat(40) } });
        if (url.endsWith('/git/tags/' + 'b'.repeat(40))) return Response.json({ object: { type: 'commit', sha: commit } });
        return publicAssets(url);
    };
    const result = await downloadRelease(version, commit, { request, refs: assert.fail, wait: assert.fail });
    assert.deepEqual(result, { receipt, bytes });
});
test('unavailable REST metadata still requires the exact remote tag and verified release bytes', async () => {
    for (const status of [403, 429, 503]) {
        let reads = 0, waits = 0;
        const request = async url => {
            if (url.startsWith('https://api.github.com/')) return new Response(null, { status });
            if (url === releaseUrl + artifactName && !reads++) return new Response(null, { status: 404 });
            return publicAssets(url);
        };
        const refs = ref => {
            assert.equal(ref, remoteTag);
            return status === 403 ? `${commit}\t${ref}\n` : `${'b'.repeat(40)}\t${ref}\n${commit}\t${ref}^{}\n`;
        };
        const result = await downloadRelease(version, commit, { request, refs, wait: async () => { waits++; } });
        assert.deepEqual(result, { receipt, bytes });
        assert.equal(reads, 2);
        assert.equal(waits, 1);
    }
});
test('a wrong tag, draft, incorrect URL or mismatched digest cannot trigger a fallback or deployment', async () => {
    const wrong = 'b'.repeat(40);
    for (const data of [{ ...published, draft: true }, { ...published, assets: [] },
        { ...published, assets: published.assets.map(a => ({ ...a, browser_download_url: a.browser_download_url + '.old' })) }]) {
        await assert.rejects(downloadRelease(version, commit, {
            request: async () => Response.json(data), refs: assert.fail, wait: assert.fail,
        }), /Unpublished|Missing release asset/);
    }
    await assert.rejects(downloadRelease(version, commit, {
        request: async url => Response.json(url.includes('/releases/') ? published : { object: { type: 'commit', sha: wrong } }),
        refs: assert.fail, wait: assert.fail,
    }), /Immutable release tag/);
    const request = async url => url.startsWith('https://api.github.com/') ? new Response(null, { status: 429 })
        : url.endsWith(artifactName) ? new Response('damaged') : publicAssets(url);
    for (const [result, message] of [
        [`${commit}\t${remoteTag}-other`, /Missing remote tag/],
        [`${wrong}\t${remoteTag}`, /Immutable release tag/],
        [`${commit}\t${remoteTag}\n${wrong}\t${remoteTag}^{}`, /Immutable release tag/],
        [`${commit}\t${remoteTag}`, /Release artifact/],
    ]) await assert.rejects(downloadRelease(version, commit, { request, refs: () => result, wait: assert.fail }), message);
});
test('an unpublished archive cannot block the host indefinitely', async () => {
    let waits = 0;
    await assert.rejects(downloadRelease(version, commit, { request: async () => new Response(null, { status: 404 }),
        refs: () => `${commit}\t${remoteTag}`, wait: async () => { waits++; } }), /HTTP 404/);
    assert.equal(waits, 2);
});
test('only the exact tested version and commit can be deployed', () => {
    assert.doesNotThrow(() => checkReceipt(receipt, version, commit, bytes));
    for (const change of [{ commit: 'b'.repeat(40) }, { version: 'pilot-0.1.19' },
        { repository: 'other/repository' }, { artifact: '../other.tgz' }, { sha256: '0'.repeat(64) }]) {
        assert.throws(() => checkReceipt({ ...receipt, ...change }, version, commit, bytes));
    }
    assert.throws(() => checkReceipt(receipt, version, commit, Buffer.from('corrupt download')));
});
test('existing release tags must never be repointed', () => {
    assert.doesNotThrow(() => assertTagTarget(commit, commit));
    assert.throws(() => assertTagTarget('b'.repeat(40), commit), /Immutable release tag/);
});
test('local checkout and preview builds cannot enter the production deploy path', () => {
    assert.throws(() => requireBuildEnvironment({}));
    assert.throws(() => requireBuildEnvironment({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'preview', WORKERS_CI_COMMIT_SHA: commit }));
    assert.throws(() => requireBuildEnvironment({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main', WORKERS_CI_COMMIT_SHA: commit }));
    assert.throws(() => requireBuildEnvironment({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'production', WORKERS_CI_COMMIT_SHA: 'production' }));
    assert.equal(requireBuildEnvironment({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'production', WORKERS_CI_COMMIT_SHA: commit }), commit);
});
test('a superseded verification cannot publish tags, releases or the production branch', () => {
    const root = mkdtempSync(join(tmpdir(), 'cislokraj-publish-'));
    try {
        mkdirSync(join(root, 'bin'));
        mkdirSync(join(root, 'artifacts/release-ci'), { recursive: true });
        writeFileSync(join(root, 'wrangler.jsonc'), JSON.stringify({ vars: { APP_RELEASE: version } }));
        writeFileSync(join(root, 'artifacts/release-ci/release-receipt.json'), JSON.stringify(receipt));
        writeFileSync(join(root, 'artifacts/release-ci', artifactName), bytes);
        const command = (name, body) => writeFileSync(join(root, 'bin', name), `#!${process.execPath}\n${body}\n`, { mode: 0o755 });
        command('git', `if (process.argv.slice(2).join(' ') !== 'rev-parse HEAD') process.exit(91); console.log('${commit}');`);
        // Any other GitHub read/write exits nonzero, including tag creation.
        command('gh', `if (process.argv.slice(2).join(' ') !== 'api repos/${repository}/git/ref/heads/main') process.exit(92); console.log(JSON.stringify({object:{sha:'${'b'.repeat(40)}'}}));`);
        const result = spawnSync(process.execPath, [fileURLToPath(new URL('../release/publish.mjs', import.meta.url))], {
            cwd: root, encoding: 'utf8', env: { ...process.env, PATH: join(root, 'bin'),
                GITHUB_ACTIONS: 'true', GITHUB_REPOSITORY: repository, GITHUB_REF: 'refs/heads/main', GITHUB_SHA: commit },
        });
        assert.equal(result.status, 0, result.stderr);
        assert.match(result.stdout, /Skipping superseded source/);
    } finally { rmSync(root, { recursive: true, force: true }); }
});
