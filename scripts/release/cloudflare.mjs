import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { artifactName, git, releaseVersion, requireBuildEnvironment, checkReceipt, assertTagTarget } from './common.mjs';
import { downloadRelease } from './download.mjs';

const commit = requireBuildEnvironment(), version = releaseVersion();
assertTagTarget(git('rev-parse', 'HEAD'), commit);
if (process.argv[2] === 'download') {
    const { receipt, bytes } = await downloadRelease(version, commit);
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
