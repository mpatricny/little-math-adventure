import { test } from 'node:test';
import assert from 'node:assert/strict';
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
