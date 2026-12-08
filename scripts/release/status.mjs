import { execFileSync } from 'node:child_process';
import { releaseVersion, git } from './common.mjs';

const report = { checkedAt: new Date().toISOString(), branch: git('rev-parse', '--abbrev-ref', 'HEAD'),
    commit: git('rev-parse', 'HEAD'), version: releaseVersion(),
    changes: execFileSync('git', ['status', '--porcelain', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean),
    latestCommit: git('log', '-1', '--format=%h %s') };
try {
    const response = await fetch('https://cislokraj.cz/release-source.json', { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    report.public = { ...(await response.json()), workerVersion: response.headers.get('x-cislokraj-worker-version') };
    report.headIsLive = report.public.commit === report.commit;
} catch (error) { report.publicError = error.message; }
console.log(JSON.stringify(report, null, 2));
