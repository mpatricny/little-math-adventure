import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

export const repository = 'mpatricny/little-math-adventure';
export const deploymentBranch = 'production';
export const artifactName = 'cislokraj-pilot.tgz';
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
export function releaseVersion() {
    const version = JSON.parse(readFileSync('wrangler.jsonc', 'utf8')).vars.APP_RELEASE;
    if (!/^pilot-\d+\.\d+\.\d+$/.test(version)) throw new Error('Invalid release version');
    return version;
}
export function checkReceipt(receipt, version, commit, bytes) {
    if (receipt.repository !== repository || receipt.version !== version || receipt.commit !== commit
        || !/^[a-f0-9]{40}$/.test(commit) || receipt.artifact !== artifactName
        || !/^[a-f0-9]{64}$/.test(receipt.sha256) || receipt.sha256 !== sha256(bytes)) {
        throw new Error('Release artifact does not match the requested version, commit or SHA-256');
    }
}
export function requireBuildEnvironment(env = process.env) {
    if (env.WORKERS_CI !== '1' || env.WORKERS_CI_BRANCH !== deploymentBranch
        || !/^[a-f0-9]{40}$/.test(env.WORKERS_CI_COMMIT_SHA ?? '')) {
        throw new Error('Production deployment is only allowed in the GitHub-connected Cloudflare build for the verified production branch');
    }
    return env.WORKERS_CI_COMMIT_SHA;
}
export function assertTagTarget(actual, expected) {
    if (actual !== expected) throw new Error(`Immutable release tag points to ${actual}, expected ${expected}`);
}
