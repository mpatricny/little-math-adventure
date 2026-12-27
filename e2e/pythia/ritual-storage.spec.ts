import { test, expect, openSeededGame, waitForScene } from '../arena/helpers/arena-harness';
import forest from '../../public/assets/data/puzzles/ritual-sites.json';
import lake from '../../public/assets/data/puzzles/silverpond-sites.json';
import pets from '../../public/assets/data/pets.json';

test.use({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, hasTouch: true });

for (const region of ['forest', 'lake'] as const) {
    test(`${region} ritual survives an aborted statistics transaction and reload`, async ({ page }) => {
        const isLake = region === 'lake';
        const scene = isLake ? 'SilverpondPythiaWorkshopMockScene' : 'PythiaWorkshopScene';
        const history = isLake ? 'silverpondRituals' : 'mathoriaRituals';
        const site = isLake ? lake.sites[0] : forest.sites.find(s => s.id === 'fox-den')!;
        const pet = pets.find(p => p.id === site.petId)!;
        const fixture = {
            seenGuides: ['pythia.intro.v1'], mana: forest.manaCost, unlockedPets: [pet.unlockedByEnemy],
            crystals: { maxCapacity: 60, crystals: [{
                id: 'geode-' + pet.id + '-5', tier: 'shard', value: 5, locked: false, mathoria: !isLake, ritualPetId: pet.id,
            }] },
        };
        await openSeededGame(page, false, {}, {}, fixture, fixture, isLake ? '/?renderer=canvas' : '/');
        const stage = page.locator('.pythia-stage');
        const tap = (id: string) => page.locator('.pythia-atelier #' + id).tap();
        async function enter() {
            await page.evaluate(key => {
                const game = (window as any).__LITTLE_MATH_GAME__;
                game.sound.mute = true;
                game.registry.set('hidePythiaWords', true);
                game.scene.getScenes(true).at(-1).scene.start(key);
            }, scene);
            await waitForScene(page, scene);
            await tap('travel');
            await tap('enter');
            await expect(stage).toHaveAttribute('data-phase', 'play');
        }
        const read = () => page.evaluate(historyKey => {
            const save = JSON.parse(localStorage.getItem('littleMathAdventure_slot_0')!);
            const round = save.player[historyKey].ritual;
            return round.owners[round.series.order[0]];
        }, history);
        await enter();
        // Check the actual canvas work, independent of how fast the host runs.
        // The ambient scene can be sampled more slowly than the input loop.
        const work = await stage.evaluate(async element => {
            const [background, puzzle] = Array.from(element.querySelectorAll('canvas'));
            const ctx = puzzle.getContext('2d')!;
            const clear = ctx.clearRect, gradient = ctx.createRadialGradient;
            let paints = 0, gradients = 0;
            ctx.clearRect = (...args) => { paints++; clear.apply(ctx, args); };
            ctx.createRadialGradient = (...args) => { gradients++; return gradient.apply(ctx, args); };
            const start = performance.now();
            try {
                await new Promise(resolve => setTimeout(resolve, 750));
                return { ms: performance.now() - start, paints, gradients,
                    background: background.width, puzzle: puzzle.width };
            } finally {
                ctx.clearRect = clear;
                ctx.createRadialGradient = gradient;
            }
        });
        expect(work.background).toBeLessThan(work.puzzle);
        expect(work.paints).toBeGreaterThan(0);
        expect(work.paints).toBeLessThanOrEqual(Math.ceil(work.ms / 64) + 1);
        expect(work.gradients).toBeLessThan(32);
        const owner = await read();
        const [first, ...others] = owner.puzzle.unknowns;
        await tap('slot-' + first.replace(':', '-'));
        // Abort the real read before its success callback. Both the request
        // and transaction reject, but only the telemetry writer should see it.
        await page.evaluate(() => {
            const get = IDBObjectStore.prototype.get;
            IDBObjectStore.prototype.get = function (key) {
                const request = get.call(this, key);
                const tx = this.transaction;
                if (tx.db.name === 'cislokraj-gameplay-v1' && this.name === 'profiles' && tx.mode === 'readwrite') {
                    IDBObjectStore.prototype.get = get;
                    tx.addEventListener('abort', () => { (window as any).captureAborted = true; });
                    tx.abort();
                }
                return request;
            };
        });
        await tap('answer-' + owner.puzzle.solution[first]);
        await page.waitForFunction(() => (window as any).captureAborted);
        expect((await read()).answers[first]).toBe(owner.puzzle.solution[first]);
        await expect(page.locator('#boot-error')).toBeHidden();
        await page.evaluate(() => sessionStorage.setItem('lma-e2e-preserve-saves', 'true'));
        await page.reload();
        await waitForScene(page, 'MenuScene');
        await enter();
        expect(await read()).toMatchObject({
            instanceId: owner.instanceId, answers: { [first]: owner.puzzle.solution[first] }, submissions: 0,
        });
        for (const key of others) {
            await tap('slot-' + key.replace(':', '-'));
            await tap('answer-' + owner.puzzle.solution[key]);
        }
        await tap('awaken');
        await expect(stage).toHaveAttribute('data-solved', '1');
        await expect(stage).toHaveAttribute('data-phase', 'play');
        await expect(page.locator('#boot-error')).toBeHidden();
    });
}

test('long histories use one key scan and preserve receipts across reloads', async ({ page }) => {
    // Serve a blank page on the Vite origin. Only the two browser stores run,
    // with no upload timer or shared development profile.
    await page.route('**/__queue-test', route => route.fulfill({ contentType: 'text/html', body: '<body></body>' }));
    await page.goto('/__queue-test');
    const result = await page.evaluate(async () => {
        const { openGameplayStore } = await import('/src/telemetry/GameplayStore.ts' as string);
        const { GameplayCaptureQueue } = await import('/src/telemetry/GameplaySync.ts' as string);
        const { openAnalyticsStore } = await import('/src/telemetry/AnalyticsStore.ts' as string);
        const store = await openGameplayStore();
        const getKey = IDBObjectStore.prototype.getKey;
        const getAllKeys = IDBObjectStore.prototype.getAllKeys;
        let lookups = 0;
        IDBObjectStore.prototype.getKey = function (key) {
            if (this.name === 'events') lookups++;
            return getKey.call(this, key);
        };
        IDBObjectStore.prototype.getAllKeys = function (...args) {
            if (this.name === 'events') lookups++;
            return getAllKeys.apply(this, args);
        };
        const id = 'long-session';
        const attempts = Array.from({ length: 1200 }, (_, sequenceIndex) => ({
            sequenceIndex, context: 'battle', timestamp: 1, responseTimeMs: 500, correct: true,
            observation: { presentationId: 'item-' + sequenceIndex, profileId: id },
        }));
        const save = { timestamp: 1, player: { name: 'A', gameplayProfileId: id },
            mathStats: { masteryData: { problemRecords: { p: { problemKey: '2+3', attempts } } } } };
        const queue = new GameplayCaptureQueue(id, (data: unknown) => store.capture(data));
        for (let i = 1; i <= 8; i++) {
            save.timestamp = i;
            void queue.capture(0, save);
        }
        await queue.idle();
        IDBObjectStore.prototype.getKey = getKey;
        IDBObjectStore.prototype.getAllKeys = getAllKeys;
        const [profile] = await store.profiles();
        const batch = await store.pending(id);
        const keys = batch.map((a: { eventKey: string }) => a.eventKey);
        await store.acknowledge(id, profile.revision, keys);
        store.close();
        const restarted = await openGameplayStore();
        await new GameplayCaptureQueue(id, (data: unknown) => restarted.capture(data)).capture(0, save);
        const received = [...keys];
        for (let i = 0; i < 12; i++) {
            const retry = await restarted.pending(id);
            if (!retry.length) break;
            const nextKeys = retry.map((a: { eventKey: string }) => a.eventKey);
            received.push(...nextKeys);
            await restarted.acknowledge(id, profile.revision, nextKeys);
        }
        // Failing to clone a new answer after the profile put must roll back both.
        const bad = { ...batch[0], eventKey: 'bad', details: { invalid: () => 0 } };
        const error = await restarted.capture({ ...profile, savedAt: 9, attempts: [bad] }).catch((e: Error) => e.name);
        const [after] = await restarted.profiles();
        restarted.close();
        const analytics = await openAnalyticsStore();
        await analytics.updateMeta('queuedBytes', () => 20 * 1024 * 1024);
        const full = await analytics.put({ id: 'test' }).catch((e: Error) => e.message);
        const empty = await analytics.pending();
        analytics.close();
        return { lookups, savedAt: after.savedAt, size: received.length, error, full, empty,
            unique: new Set(received).size };
    });
    expect(result).toEqual({ lookups: 1, savedAt: 8, size: 1200, error: 'DataCloneError',
        full: 'analytics_queue_full', empty: [], unique: 1200 });
});
