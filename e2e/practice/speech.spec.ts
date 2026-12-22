import type { Page } from 'playwright/test';
import { test, expect, openSeededGame, waitForScene } from '../arena/helpers/arena-harness';
import { victoryStep } from '../arena/helpers/victory-steps';
import { tapPracticeControl as tap } from './controls';
import { sound, enableNarration } from '../helpers/path-voices';

// A slow renderer may paint the next frame after a short sentence ends.
// Sample the channel when the source starts and use the audio clock for gaps.
interface Playback { started: number; duration: number; voices: number; id?: string }
async function observePlayback(page: Page) {
    await page.evaluate(async () => {
        const { gameAudio } = await import('/src/audio/AudioDirector.ts');
        const mix = gameAudio();
        const records: Playback[] = (window as any).playedCues = [];
        const original = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
            const snap = mix.snapshot();
            const record: Playback = { started: this.context.currentTime, duration: this.buffer!.duration, voices: snap.voiceCount };
            original.apply(this, args);
            // AudioDirector records the id immediately after source.start().
            queueMicrotask(() => {
                record.id = mix.snapshot().events[snap.events.length]?.id;
                records.push(record);
            });
        };
    });
}

async function played(page: Page): Promise<Playback[]> {
    return page.evaluate(() => (window as any).playedCues);
}

function expectFinishedBefore(records: Playback[], first: string, next: string) {
    const from = records.find(r => r.id === first)!;
    const to = records.find(r => r.id === next)!;
    // Allow one render quantum at the browser's audio sample rate.
    expect(to.started - from.started).toBeGreaterThanOrEqual(from.duration - .004);
}

async function start(page: Page, renderer: 'webgl' | 'canvas', voice: number) {
    if (renderer === 'canvas') await page.setViewportSize({ width: 1024, height: 768 });
    await openSeededGame(page, true, {}, {}, { name: 'Iva', profileAppearanceIndex: 0 },
        { name: 'Kiki', profileAppearanceIndex: 1 }, '/?renderer=' + renderer);
    await enableNarration(page, voice);
    await observePlayback(page);
}

/** Frozen results for two children with intentionally different milestones.
 * Uses the real VictoryScene, scene changes, mixer, requests and Web Audio. */
async function paired(page: Page, delayed = false) {
    await page.evaluate(async delayed => {
        const { SaveSystem } = await import('/src/systems/SaveSystem.ts');
        const { CoopSessionManager } = await import('/src/systems/CoopSessionManager.ts');
        const { accuracyRequirement, entryReadiness, minimumRequirement, speedRequirement } =
            await import('/src/systems/CatacombRequirements.ts');
        const { activityResult } = await import('/src/systems/ActivityProgress.ts');
        const { gameAudio } = await import('/src/audio/AudioDirector.ts');
        const game = (window as any).__LITTLE_MATH_GAME__;
        const coop = CoopSessionManager.getInstance();
        coop.startSession(0, 1);
        for (const data of [coop.getPlayerAMasteryData(), coop.getPlayerBMasteryData()]) {
            data!.subAtoms.A1.state = 'secure';
            data!.subAtoms.A2.state = 'secure';
        }
        const players = [0, 1].map(slot => SaveSystem.getProfileIdentity(SaveSystem.readSnapshot(slot)!.player, slot));
        const first = { slot: 0, level: 6, attack: 3, hp: 7, trials: [],
            introduced: true, practice: 'A1', selection: { mode: 'practice', targetId: 'A1' } } as const;
        const second = { ...first, slot: 1, introduced: false, selection: { mode: 'progress' },
            progress: { targetId: 'A1', percentage: 80 } } as const;
        const door = { targetId: 'A1', stage: 'mastery_challenge' } as const;
        const snapshot = (ms: number) => {
            const readiness = entryReadiness({ targetId: 'A1', completed: false,
                prerequisite: minimumRequirement('previous-stage', 1, 1),
                speed: speedRequirement(ms, 5000), accuracy: accuracyRequirement(18, 20, .85) });
            return { clock: 'normalized', milestone: { ...door, readiness, ready: readiness.ready } };
        };
        const loot = { crystalDrops: [], crystalLabels: [], crystalOverflow: false };
        const piece = { ...loot, crystalDrops: [{ tier: 'shard', value: 1, mathoria: true }] };
        const audio = gameAudio();
        if (!delayed) void audio.effect('reward.victory', audio);
        game.scene.keys.MenuScene.scene.start('VictoryScene', {
            returnScene: 'TownScene', returnData: {}, coopMode: true, players, ownerSlots: [0, 1],
            foes: [game.cache.json.get('enemies').find((foe: { id: string }) => foe.id === 'silverpond_bubble_crab')],
            learningResults: [
                activityResult({ ...first, trials: [] }, { ...first, trials: [door], practice: 'A2' }),
                activityResult({ ...second, trials: [] }, { ...second, trials: [], level: 7, hp: 8, attack: 4,
                    progress: { targetId: 'A2', percentage: 0 } }),
            ],
            goldReward: 35, goldRewardA: 28, goldRewardB: 7, ...loot, personalLoot: [piece, delayed ? loot : piece],
            isFirstDefeat: false, isPerfectDefeat: true, wasPerfectBefore: false,
            practiceRewardA: { targetId: 'A1', mana: 1, journey: { targetId: 'A1', before: snapshot(5600), after: snapshot(3100) } },
        });
    }, delayed);
    await waitForScene(page, 'VictoryScene');
    expect(await victoryStep(page)).toMatchObject({ kind: 'shared', art: '10c-pod-hladinou' });
}

// The offline downloader deliberately caches all voices, also when muted.
// Track only the mixer's foreground requests and leave background caching alone.
async function watchVoice(page: Page, delay = false) {
    await page.evaluate(delay => {
        const original = window.fetch;
        const calls: string[] = (window as any).voiceRequests = [];
        window.fetch = async (input, options) => {
            const url = String(input);
            if (/vo\.paths\..*\.wav$/.test(url) && options?.priority !== 'low') {
                calls.push(url);
                if (delay && url.endsWith('/vo.paths.win.water.wav')) {
                    const response = original(input, options);
                    await new Promise(resolve => window.addEventListener('release-speech', resolve, { once: true }));
                    (window as any).voiceReleased = true;
                    return response;
                }
            }
            return original(input, options);
        };
    }, delay);
}

async function line(page: Page, expected: string[]) {
    await expect.poll(async () => (await sound(page)).lines, { timeout: 18000, intervals: [75, 120, 180] }).toEqual(expected);
    const voices = (await played(page)).filter(r => r.id?.startsWith('vo.paths.'));
    expect(voices.map(r => [r.id, r.voices])).toEqual(expected.map(id => ['vo.paths.' + id, 1]));
}

test('speech follows the fanfare, both children and the two choices without overlap', async ({ page }) => {
    await start(page, 'webgl', 1);
    await paired(page);
    const spoken = ['win.water', 'win.crystals'];
    await line(page, spoken);
    const shared = await played(page);
    expectFinishedBefore(shared, 'reward.victory', 'vo.paths.win.water');
    expectFinishedBefore(shared, 'vo.paths.win.water', 'vo.paths.win.crystals');
    await page.keyboard.press('Space');
    expect(await victoryStep(page)).toMatchObject({ kind: 'practice', owner: 0 });
    spoken.push('fox.open');
    await line(page, spoken);
    await page.keyboard.press('Enter');
    expect(await victoryStep(page)).toMatchObject({ kind: 'level', owner: 1 });
    spoken.push('level.both', 'level.next');
    await line(page, spoken);
    expectFinishedBefore(await played(page), 'vo.paths.level.both', 'vo.paths.level.next');
    await page.keyboard.press('Space');
    expect(await victoryStep(page)).toMatchObject({ kind: 'choice', owner: 0 });
    spoken.push('choice.ask');
    await line(page, spoken);
    await tap(page, 'pathPractice');
    expect((await sound(page)).count).toBe(0);
    expect(await victoryStep(page)).toMatchObject({ kind: 'choice', owner: 1 });
    spoken.push('choice.intro');
    await line(page, spoken);
    await tap(page, 'pathProgress');
    expect((await sound(page)).count).toBe(0);
    await waitForScene(page, 'TownScene');
    expect((await sound(page)).lines).toEqual(spoken);
});

test('a late download, a mute toggle and a pause cannot revive previous lines', async ({ page }) => {
    await start(page, 'canvas', 1);
    await watchVoice(page, true);
    await paired(page, true);
    await page.waitForFunction(() => (window as any).voiceRequests.some((url: string) => url.endsWith('vo.paths.win.water.wav')));
    await tap(page, 'pathContinue');
    expect(await victoryStep(page)).toMatchObject({ kind: 'practice', owner: 0 });
    await line(page, ['fox.open']);
    await page.evaluate(() => window.dispatchEvent(new Event('release-speech')));
    await page.waitForFunction(() => (window as any).voiceReleased);
    expect(await victoryStep(page)).toMatchObject({ kind: 'practice', owner: 0 });
    await tap(page, 'pathContinue');
    expect(await victoryStep(page)).toMatchObject({ kind: 'level', owner: 1 });
    await line(page, ['fox.open', 'level.both']);
    await page.evaluate(async () => {
        const audio = (await import('/src/audio/AudioDirector.ts')).gameAudio();
        audio.setVolume('voice', 0);
        audio.setVolume('voice', 1);
    });
    await expect.poll(async () => (await sound(page)).busy).toBe(false);
    await tap(page, 'pathContinue');
    expect(await victoryStep(page)).toMatchObject({ kind: 'choice', owner: 0 });
    await line(page, ['fox.open', 'level.both', 'choice.ask']);
    await page.evaluate(() => { (window as any).__LITTLE_MATH_GAME__.scene.pause('VictoryScene'); });
    await expect.poll(async () => (await sound(page)).busy).toBe(false);
    await page.evaluate(() => { (window as any).__LITTLE_MATH_GAME__.scene.resume('VictoryScene'); });
    expect(await victoryStep(page)).toMatchObject({ kind: 'choice', owner: 0 });
    await tap(page, 'pathProgress');
    expect(await victoryStep(page)).toMatchObject({ kind: 'choice', owner: 1 });
    await line(page, ['fox.open', 'level.both', 'choice.ask', 'choice.intro']);
    await tap(page, 'pathProgress');
    await waitForScene(page, 'TownScene');
    expect((await sound(page)).busy).toBe(false);
});

test('a muted family needs no foreground voice download to finish all five cards', async ({ page }) => {
    await start(page, 'canvas', 0);
    await watchVoice(page);
    await paired(page, true);
    for (const kind of ['shared', 'practice', 'level', 'choice', 'choice']) {
        const step = await victoryStep(page);
        expect(step.kind).toBe(kind);
        await tap(page, step.button);
    }
    await waitForScene(page, 'TownScene');
    expect((await sound(page)).lines).toEqual([]);
    expect(await page.evaluate(() => (window as any).voiceRequests)).toEqual([]);
});
test('unreadable voice data cannot block the result or the next child', async ({ page }) => {
    await page.route('**/vo.paths.win.water.wav', route => route.fulfill({ contentType: 'audio/wav', body: 'invalid' }));
    await start(page, 'canvas', 1);
    await paired(page, true);
    await expect.poll(async () => (await sound(page)).events.some(event =>
        event.type === 'unavailable' && event.id === 'vo.paths.win.water')).toBe(true);
    expect((await sound(page)).busy).toBe(false);
    await tap(page, 'pathContinue');
    expect(await victoryStep(page)).toMatchObject({ kind: 'practice', owner: 0 });
    await line(page, ['fox.open']);
    await tap(page, 'pathContinue');
    expect(await victoryStep(page)).toMatchObject({ kind: 'level', owner: 1 });
    await line(page, ['fox.open', 'level.both']);
});
