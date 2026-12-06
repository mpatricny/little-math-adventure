import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { repository, artifactName, git, releaseVersion, requireBuildEnvironment, checkReceipt, assertTagTarget } from './common.mjs';

const commit = requireBuildEnvironment(), version = releaseVersion();
assertTagTarget(git('rev-parse', 'HEAD'), commit);
const apiRoot = `https://api.github.com/repos/${repository}`;
async function get(url, json = true) {
    const response = await fetch(url, { signal: AbortSignal.timeout(json ? 20_000 : 180_000),
        headers: { Accept: json ? 'application/vnd.github+json' : 'application/octet-stream' } });
    if (!response.ok) throw new Error(`GitHub release request failed: HTTP ${response.status}`);
    return json ? response.json() : Buffer.from(await response.arrayBuffer());
}
if (process.argv[2] === 'download') {
    // Both services start on the same push. Never deploy until GitHub's checks
    // have produced a release and the exact tested archive is available.
    let release;
    const deadline = Date.now() + 16 * 60_000;
    while (!release && Date.now() < deadline) {
        try { release = await get(`${apiRoot}/releases/tags/${version}`); }
        catch (error) { console.log(`Waiting for verified ${version}: ${error.message}`); await delay(30_000); }
    }
    if (!release || release.draft || release.tag_name !== version) throw new Error('Verified GitHub release is unavailable');
    const ref = await get(`${apiRoot}/git/ref/tags/${version}`);
    const tagCommit = ref.object.type === 'tag' ? (await get(`${apiRoot}/git/tags/${ref.object.sha}`)).object.sha : ref.object.sha;
    assertTagTarget(tagCommit, commit);
    function asset(name) {
        const url = release.assets.find(asset => asset.name === name)?.browser_download_url;
        if (!url?.startsWith(`https://github.com/${repository}/releases/download/${version}/`)) throw new Error(`Missing release asset ${name}`);
        return url;
    }
    const receipt = JSON.parse((await get(asset('release-receipt.json'), false)).toString());
    const bytes = await get(asset(artifactName), false);
    checkReceipt(receipt, version, commit, bytes);
    mkdirSync('artifacts/release-ci', { recursive: true });
    writeFileSync(`artifacts/release-ci/${artifactName}`, bytes);
    const members = execFileSync('tar', ['-tzf', `artifacts/release-ci/${artifactName}`], { encoding: 'utf8' }).trim().split('\n');
    if (members.some(name => !name.startsWith('pilot/') || name.split('/').includes('..'))) throw new Error('Invalid archive paths');
    rmSync('dist/pilot', { recursive: true, force: true });
    mkdirSync('dist', { recursive: true });
    execFileSync('tar', ['-xzf', `artifacts/release-ci/${artifactName}`, '-C', 'dist']);
    writeFileSync('artifacts/release-ci/release-receipt.json', JSON.stringify(receipt));
    console.log(`Downloaded tested ${version}: ${commit}; SHA-256 ${receipt.sha256}`);
} else if (process.argv[2] === 'deploy') {
    const receipt = JSON.parse(readFileSync('artifacts/release-ci/release-receipt.json', 'utf8'));
    checkReceipt(receipt, version, commit, readFileSync(`artifacts/release-ci/${artifactName}`));
    const source = JSON.parse(readFileSync('dist/pilot/release-source.json', 'utf8'));
    if (source.commit !== commit || source.version !== version) throw new Error('Extracted build does not match release');
    execFileSync(process.execPath, ['infra/cloudflare/check-assets.mjs'], { stdio: 'inherit' });
    execFileSync('node_modules/.bin/wrangler', ['deploy', '--strict', '--tag', version, '--message',
        `${commit} artifact ${receipt.sha256}`], { stdio: 'inherit' });
} else throw new Error('Expected download or deploy');
