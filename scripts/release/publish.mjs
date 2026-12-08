import { readFileSync, appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { repository, deploymentBranch, artifactName, git, releaseVersion, checkReceipt, assertTagTarget } from './common.mjs';

const version = releaseVersion(), commit = git('rev-parse', 'HEAD');
if (process.env.GITHUB_ACTIONS !== 'true' || process.env.GITHUB_REPOSITORY !== repository
    || process.env.GITHUB_REF !== 'refs/heads/main' || process.env.GITHUB_SHA !== commit) {
    throw new Error('Only the verified GitHub main workflow may publish a release');
}
const receipt = JSON.parse(readFileSync('artifacts/release-ci/release-receipt.json', 'utf8'));
checkReceipt(receipt, version, commit, readFileSync(`artifacts/release-ci/${artifactName}`));
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const api = path => JSON.parse(gh('api', `repos/${repository}/${path}`));
// Concurrent verification must not let an older successful run publish after
// its replacement was pushed. Publication itself is serialized by the job.
if (api('git/ref/heads/main').object.sha !== commit) {
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'published=false\n');
    console.log(`Skipping superseded source ${commit}; main has advanced`);
    process.exit(0);
}
// Every write is once only. Ambiguous failures stop the job for inspection.
function ensureTag(tag, sha, originalTag) {
    const refs = JSON.parse(gh('api', `repos/${repository}/git/matching-refs/tags/${tag}`));
    const ref = refs.find(ref => ref.ref === `refs/tags/${tag}`);
    if (ref) {
        const target = ref.object.type === 'tag'
            ? api(`git/tags/${ref.object.sha}`).object.sha : ref.object.sha;
        assertTagTarget(target, sha);
    } else if (originalTag) {
        // Preserve the original annotated tag object, including its timezone.
        // This token exists only inside the authorized GitHub Actions job.
        const object = execFileSync('git', ['mktag'], { input: originalTag, encoding: 'utf8' }).trim();
        git('update-ref', `refs/tags/${tag}`, object);
        execFileSync('git', ['push', 'origin', `refs/tags/${tag}`], { stdio: 'inherit', env: { ...process.env,
            GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
            GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${process.env.GH_TOKEN}`).toString('base64')}` } });
    } else {
        gh('api', `repos/${repository}/git/refs`, '--method', 'POST', '-f', `ref=refs/tags/${tag}`, '-f', `sha=${sha}`);
    }
}
// Reconcile the original, already deployed 0.1.19 source without changing it.
const legacyCommit = '13090f261740f55067125c2fc16542491125bd91';
git('merge-base', '--is-ancestor', legacyCommit, commit);
ensureTag('pilot-0.1.19', legacyCommit, `object ${legacyCommit}\ntype commit\ntag pilot-0.1.19\ntagger mpatricny <mpatricny@gmail.com> 1796558810 +0100\n\npilot-0.1.19: approved training feedback and reliable updates\n`);
ensureTag(version, commit);
// Do not overwrite assets of a published release on retries.
const releases = JSON.parse(gh('api', `repos/${repository}/releases?per_page=100`));
if (releases.some(release => release.tag_name === version)) {
    throw new Error(`${version} already has a release; inspect it instead of overwriting artifacts`);
}
gh('release', 'create', version, `artifacts/release-ci/${artifactName}`, 'artifacts/release-ci/release-receipt.json',
    '--repo', repository, '--verify-tag', '--title', version, '--notes-file', `docs/releases/${version}.md`);
console.log(`Published ${version} at ${commit}; SHA-256 ${receipt.sha256}`);
// Cloudflare starts only after the tested artifact exists. Waiting for all the
// browser tests inside Workers Builds would exceed its 20-minute build limit.
const branches = api(`git/matching-refs/heads/${deploymentBranch}`);
const deployed = branches.find(ref => ref.ref === `refs/heads/${deploymentBranch}`);
if (!deployed) {
    gh('api', `repos/${repository}/git/refs`, '--method', 'POST', '-f', `ref=refs/heads/${deploymentBranch}`, '-f', `sha=${commit}`);
} else if (deployed.object.sha !== commit) {
    gh('api', `repos/${repository}/git/refs/heads/${deploymentBranch}`, '--method', 'PATCH', '-f', `sha=${commit}`, '-F', 'force=false');
}
assertTagTarget(api(`git/ref/heads/${deploymentBranch}`).object.sha, commit);
console.log(`Verified deployment branch ${deploymentBranch} at ${commit}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'published=true\n');
