import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { repository, artifactName, assertTagTarget, checkReceipt } from './common.mjs';

const publicRepo = `https://github.com/${repository}`;
const api = `https://api.github.com/repos/${repository}`;
const receiptName = 'release-receipt.json';

// Workers Builds can share a public REST quota. The same published tag can
// also be verified by Git, without a token or trusting a cached local ref.
function remoteRefs(ref) {
    return execFileSync('git', ['ls-remote', '--exit-code', '--tags', `${publicRepo}.git`, ref, `${ref}^{}`], {
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }, timeout: 20_000, encoding: 'utf8',
    });
}

class Unavailable extends Error {}

export async function downloadRelease(version, commit, { request = fetch, refs = remoteRefs, wait = delay } = {}) {
    if (!/^pilot-\d+\.\d+\.\d+$/.test(version) || !/^[a-f0-9]{40}$/.test(commit)) throw new Error('Invalid release identity');
    const ref = `refs/tags/${version}`;
    const asset = name => `${publicRepo}/releases/download/${version}/${name}`;
    async function read(url, metadata = false) {
        const signal = AbortSignal.timeout(url === asset(artifactName) ? 180_000 : 20_000);
        const headers = { Accept: metadata ? 'application/vnd.github+json' : 'application/octet-stream' };
        let response;
        try { response = await request(url, { signal, headers }); }
        catch (error) { throw new Unavailable(error.message); }
        if (!response.ok) {
            const retryable = [403, 404, 408, 429].includes(response.status) || response.status >= 500;
            const Failure = retryable ? Unavailable : Error;
            throw new Failure(`GitHub returned HTTP ${response.status}`);
        }
        try { return Buffer.from(await response.arrayBuffer()); }
        catch (error) { throw new Unavailable(error.message); }
    }

    const metadata = async path => JSON.parse(await read(api + path, true));
    let tagCommit;
    try {
        const release = await metadata(`/releases/tags/${version}`);
        if (release.draft || release.tag_name !== version) throw new Error('Unpublished or incorrect release');
        for (const name of [receiptName, artifactName]) {
            if (!release.assets.some(item => item.name === name && item.browser_download_url === asset(name))) {
                throw new Error(`Missing release asset ${name}`);
            }
        }
        let { object } = await metadata(`/git/ref/tags/${version}`);
        if (object.type === 'tag') object = (await metadata(`/git/tags/${object.sha}`)).object;
        if (object.type !== 'commit') throw new Error('Invalid release tag');
        tagCommit = object.sha;
    } catch (error) {
        if (!(error instanceof Unavailable)) throw error;
        console.log(`${error.message}. Checking the published ${version} tag with Git.`);
        const tags = new Map(refs(ref).trim().split('\n').map(line => line.split('\t').reverse()));
        if (!tags.has(ref)) throw new Error(`Missing remote tag ${version}`);
        tagCommit = tags.get(`${ref}^{}`) ?? tags.get(ref);
    }
    assertTagTarget(tagCommit, commit);
    // Both paths use the same public GitHub Release URLs. Retry transient
    // reads only, never a mismatch, publication or deployment.
    async function download(name) {
        for (let attempt = 1; ; attempt++) {
            try { return await read(asset(name)); }
            catch (error) {
                if (!(error instanceof Unavailable) || attempt >= 3) throw error;
                console.log(`${error.message}. Waiting for ${name} (attempt ${attempt}).`);
                await wait(attempt * 5_000);
            }
        }
    }
    const receipt = JSON.parse(await download(receiptName));
    const bytes = await download(artifactName);
    checkReceipt(receipt, version, commit, bytes);
    return { receipt, bytes };
}
