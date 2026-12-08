import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { repository, artifactName, git, releaseVersion, sha256 } from './common.mjs';

const version = releaseVersion();
const commit = git('rev-parse', 'HEAD');
if (process.env.GITHUB_ACTIONS !== 'true' || process.env.GITHUB_REPOSITORY !== repository
    || process.env.GITHUB_SHA !== commit) throw new Error('Release packages must be built by GitHub Actions');
const output = 'artifacts/release-ci';
mkdirSync(output, { recursive: true });
const manifest = JSON.parse(readFileSync('dist/pilot/offline-manifest.json', 'utf8'));
const source = { version, commit, repository, runtimeMetadata: true, manifestRevision: manifest.revision,
    workflow: `https://github.com/${repository}/actions/runs/${process.env.GITHUB_RUN_ID}` };
writeFileSync('dist/pilot/release-source.json', JSON.stringify(source, null, 2) + '\n');
execFileSync('tar', ['-czf', `${output}/${artifactName}`, '-C', 'dist', 'pilot']);
writeFileSync(`${output}/release-receipt.json`, JSON.stringify({ ...source, artifact: artifactName,
    sha256: sha256(readFileSync(`${output}/${artifactName}`)) }, null, 2) + '\n');
console.log(JSON.stringify(source));
