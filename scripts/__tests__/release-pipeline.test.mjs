import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { repository, artifactName, sha256, checkReceipt, assertTagTarget, requireBuildEnvironment } from '../release/common.mjs';

const commit = 'a'.repeat(40), version = 'pilot-0.1.20', bytes = Buffer.from('tested release');
const receipt = { repository, artifact: artifactName, commit, version, sha256: sha256(bytes) };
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
