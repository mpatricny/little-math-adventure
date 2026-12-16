import type { Page } from 'playwright/test';
import {
    test,
    expect,
    openSeededGame,
    waitForScene,
    activateCoopSession,
    startArenaPreview,
    startBattleFromPreview,
    winBattleToVictory,
    markBattleAttemptImperfect,
} from '../arena/helpers/arena-harness';
import { getProductionWaveExpectation } from '../arena/helpers/production-encounters';
import { tapPracticeControl } from '../practice/controls';
import encounters from '../../public/assets/data/encounters.json';
import catalog from '../../public/assets/data/puzzles/ritual-sites.json';

const guides = ['arena.free.v1', 'pythia.intro.v1'];
const forge = 'CrystalForgeScene';
const fox = 'pet_catacomb_A';
const book = 'PythiaWorkshopScene';
const click = (page: Page, id: string) => page.locator('.pythia-atelier #' + id).click();
const snapshot = async (page: Page, name: string) => {
    await page.evaluate(
        () =>
            new Promise<void>((resolve) => {
                const game = (window as any).__LITTLE_MATH_GAME__;
                game.events.once('poststep', () => game.events.once('poststep', () => resolve()));
            }),
    );
    await page.screenshot({ path: 'artifacts/geode/' + name + '.jpg', quality: 92 });
};
const saved = (page: Page, i = 0) =>
    page.evaluate((i) => JSON.parse(localStorage.getItem('littleMathAdventure_slot_' + i)!).player, i);
async function start(page: Page, key: string, blind = false) {
    await page.evaluate(
        ({ key, blind }) => {
            const g = (window as any).__LITTLE_MATH_GAME__;
            g.sound.mute = true;
            g.registry.set('hidePythiaWords', blind);
            g.scene.getScenes(true).at(-1).scene.start(key);
        },
        { key, blind },
    );
    await waitForScene(page, key);
    await expect(page.locator('.pythia-atelier')).toHaveAttribute(
        'data-page',
        key === forge ? 'shelf' : 'room',
    );
}
async function reload(page: Page) {
    await page.evaluate(() => sessionStorage.setItem('lma-e2e-preserve-saves', 'true'));
    await page.reload();
    await waitForScene(page, 'MenuScene');
}

test('first arena award shows two numbered pieces, with no perfect bonus', async ({ page }) => {
    await openSeededGame(page, false, {}, {}, { seenGuides: guides });
    const first = getProductionWaveExpectation(1, 0, 'solo');
    await startArenaPreview(page, first.target);
    await startBattleFromPreview(page);
    await markBattleAttemptImperfect(page);
    await winBattleToVictory(page);
    await page.waitForFunction(
        () =>
            !!(window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.children.getByName(
                'battleVictoryResult',
            ),
    );
    await snapshot(page, 'arena');
    const findings = await page.evaluate(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene;
        const icons: string[] = [],
            values: string[] = [];
        function read(o: any) {
            if (o.getData?.('rewardKind') === 'forge-numbered-shard') icons.push(o.texture.key);
            if (o.name === 'geodeRewardValue') values.push(o.text);
            o.list?.forEach(read);
        }
        read(s.children.getByName('battleVictoryResult'));
        return { icons, values };
    });
    expect(findings).toEqual({ icons: ['forge-numbered-shard', 'forge-numbered-shard'], values: ['1', '4'] });
    expect((await saved(page)).crystals.crystals.map((c: any) => c.value)).toEqual([1, 4]);
});

test('bag, correction, split, merge, reload, cut and awakening at the fox den', async ({ page }) => {
    await openSeededGame(
        page,
        false,
        { completedArenaLevels: [1] },
        {},
        { seenGuides: guides, unlockedPets: ['catacomb_creature_A'] },
    );
    await start(page, forge);
    await snapshot(page, 'orders');
    await click(page, 'recipe-6');
    await expect(page.locator('#bag')).toHaveAttribute('aria-pressed', 'true');
    await snapshot(page, 'board');
    await click(page, 'bag');
    await expect(page.locator('#bank-1')).toHaveCount(0);
    await snapshot(page, 'closed');
    await click(page, 'bag');
    const original = await saved(page);
    const w = original.geodeForge.work,
        q = w.q;
    const goal = q.slots.map((id: number) => {
        const [a, b] = q.links.find((edge: number[]) => edge[2] === id);
        return q.preset[a] + q.preset[b];
    });
    expect(goal.sort((a: number, b: number) => a - b)).toEqual([2, 3]);
    const two = q.preset[0] + q.preset[1] === 2 ? 0 : 1,
        three = 1 - two;
    const one = page.locator('#bank-1');
    await one.hover();
    await snapshot(page, 'hover');
    await page.mouse.down();
    await snapshot(page, 'pressed');
    await page.mouse.move(50, 350);
    await page.mouse.up();
    await snapshot(page, 'out');
    await one.dragTo(page.locator('#slot-' + two));
    await click(page, 'bank-3');
    await click(page, 'slot-' + three);
    await click(page, 'test');
    await snapshot(page, 'error');
    expect((await saved(page)).geodeForge.work.ids.every((id: any) => id != null)).toBe(true);
    await click(page, 'slot-' + two);
    await click(page, 'bank-4');
    await click(page, 'split');
    await snapshot(page, 'split');
    await click(page, 'pair-2');
    await expect(page.locator('#cancel')).toHaveCount(0);
    const afterSplit = await saved(page);
    expect(afterSplit.geodeForge.work.ids[three]).toBe(
        w.pieces.indexOf(afterSplit.geodeForge.work.pieces[afterSplit.geodeForge.work.ids[three]]),
    );
    await click(page, 'merge');
    await click(page, 'bank-2');
    await click(page, 'bank-2');
    await snapshot(page, 'merge');
    await click(page, 'result-3');
    expect((await saved(page)).geodeForge).toEqual(afterSplit.geodeForge);
    await click(page, 'result-4');
    expect((await saved(page)).crystals.crystals.length).toBe(original.crystals.crystals.length);
    await click(page, 'undo');
    await reload(page);
    await start(page, book);
    await click(page, 'toForge');
    await click(page, 'recipe-6');
    await expect(page.locator('#slot-' + three)).toHaveAttribute('aria-label', 'Vrátit 3');
    await click(page, 'bank-2');
    await click(page, 'slot-' + two);
    await snapshot(page, 'filled');
    await click(page, 'test');
    await expect(page.locator('#take')).toBeVisible();
    await snapshot(page, 'polished');
    const cut = await saved(page);
    expect(cut.mana).toBe(original.mana + catalog.manaCost);
    expect(cut.crystals.crystals.filter((c: any) => c.ritualPetId)).toMatchObject([
        { value: 5, ritualPetId: fox },
    ]);
    await click(page, 'take');
    await expect(page.locator('.pythia-atelier')).toHaveAttribute('data-site', 'fox-den');
    await expect(page.locator('.pythia-atelier')).toHaveAttribute('data-page', 'guide');
    await snapshot(page, 'book');
    await click(page, 'atlas');
    await expect(page.locator('#enter')).toBeEnabled();
    await click(page, 'enter');
    await expect(page.locator('.pythia-atelier')).toHaveAttribute('data-page', 'ritual');
    for (let i = 0; i < catalog.roundsPerPlayer; i++) {
        const stage = page.locator('.pythia-stage');
        await expect(stage).toHaveAttribute('data-solved', String(i));
        await expect(stage).toHaveAttribute('data-phase', 'play');
        const player = await saved(page);
        expect(player.mana).toBe(cut.mana);
        expect(player.mathoriaRituals.completed).toHaveLength(0);
        const owner: any = Object.values(player.mathoriaRituals.ritual.owners)[0];
        for (const k of owner.puzzle.unknowns) {
            await click(page, 'slot-' + k.replace(':', '-'));
            await click(page, 'answer-' + owner.puzzle.solution[k]);
        }
        await click(page, 'awaken');
    }
    await expect.poll(async () => (await saved(page)).mathoriaRituals.completed.length).toBe(1);
    const done = await saved(page);
    expect(done.mathoriaRituals.completed[0].siteId).toBe('fox-den');
    expect(done.activePet).toBe(fox);
    expect(done.mana).toBe(original.mana);
    expect(done.crystals).toEqual(cut.crystals);
});

test.describe('tablet', () => {
    test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true, reducedMotion: 'reduce' });
    test('the second arena shows the actual numbered drops and the separate seal over both pages', async ({
        page,
    }) => {
        const arena = Object.values(encounters.scenes.ArenaScene.arenas).find(
            (a) => a.level === catalog.lastCatalogArena,
        )!;
        const wave = arena.waves.findIndex((w) => w.id === arena.metadata.completionEncounterId);
        const final = getProductionWaveExpectation(arena.level, wave, 'solo');
        await openSeededGame(
            page,
            false,
            { arenaLevel: arena.level, completedArenaLevels: [1] },
            {},
            { seenGuides: guides },
        );
        await startArenaPreview(page, final.target);
        await startBattleFromPreview(page);
        await winBattleToVictory(page);
        await page.waitForFunction(
            () =>
                !!(window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.children.getByName(
                    'battleVictoryResult',
                ),
        );
        const values: string[] = [];
        const { crystals: items } = (await saved(page)).crystals;
        expect(items.filter((c: any) => c.tier === 'special_porcupine')).toHaveLength(1);
        for (const n of [1, 2]) {
            await snapshot(page, 'seal-' + n);
            values.push(
                ...(await page.evaluate(() => {
                    const victory = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene;
                    const pageValues: string[] = [];
                    function read(o: any) {
                        if (o.name === 'geodeRewardValue') pageValues.push(o.text);
                        if (o.getData?.('rewardKind') === 'forge-briar-seal') pageValues.push('seal');
                        o.list?.forEach(read);
                    }
                    read(victory.children.getByName('battleVictoryResult'));
                    return pageValues;
                })),
            );
            if (n === 1) await tapPracticeControl(page, 'victoryNextHost');
        }
        expect(values).toEqual(
            items.map((c: any) => (c.tier === 'special_porcupine' ? 'seal' : String(c.value))),
        );
    });
    test('20 denominations, personal level, touch and no words on Canvas', async ({ page }) => {
        const pieces = [...Array.from({ length: 20 }, (_, i) => i + 1), ...Array(8).fill(1)];
        const buildings = ['arena-building', 'shop', 'Crystal Forge small', 'witch', 'guild'];
        await openSeededGame(
            page,
            false,
            { completedArenaLevels: [1, 2] },
            {},
            {
                townProgress: {
                    unlockedBuildings: buildings,
                    revealedBuildings: buildings,
                    visitedBuildings: buildings,
                    totalWavesCompleted: 10,
                    wavesAfterForgeUnlock: 5,
                },
                seenGuides: guides,
                unlockedPets: ['catacomb_creature_A'],
                crystals: {
                    maxCapacity: 60,
                    crystals: pieces.map((value, i) => ({
                        id: 'test-' + i,
                        tier: 'shard',
                        value,
                        locked: false,
                        mathoria: true,
                    })),
                },
            },
            {},
            '/?renderer=canvas',
        );
        await page.evaluate(async () => {
            const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
            const { webReviewMastery } = await import('/src/systems/puzzles/NumberWebProgression.ts');
            const gm = GameStateManager.getInstance();
            Object.assign(gm.getMasteryData(), webReviewMastery('H4', true));
            gm.save();
        });
        await start(page, forge, true);
        const tap = (id: string) => page.locator('.geode-forge #' + id).tap();
        await tap('next');
        await snapshot(page, 'tablet-shelf');
        await tap('recipe-6');
        await expect(page.locator('[id^=bank-]')).toHaveCount(20);
        const tooSmall = await page.locator('[id^=bank-], [id^=slot-]').evaluateAll((nodes) =>
            nodes
                .filter((node) => {
                    const box = node.getBoundingClientRect();
                    return Math.min(box.width, box.height) < 44;
                })
                .map((node) => node.id),
        );
        expect(tooSmall).toEqual([]);
        await snapshot(page, 'tablet-full');
        const work = (await saved(page)).geodeForge.work;
        expect(work.q.rows).toHaveLength(5);
        await tap('bank-3');
        await tap('slot-0');
        await tap('split');
        await snapshot(page, 'tablet-disabled');
        await tap('bank-20');
        await snapshot(page, 'tablet-20');
        await tap('cancel');
        expect((await saved(page)).geodeForge.work.ids[0]).not.toBeNull();
        await tap('demo');
        await snapshot(page, 'tablet-demo');
        await tap('skip');
        await tap('orders');
        await tap('town');
        await waitForScene(page, 'TownScene');
        await expect(page.locator('.geode-forge')).toHaveCount(0);
        const building = await page.evaluate(() => {
            const town = (window as any).__LITTLE_MATH_GAME__.scene.keys.TownScene;
            const box = town.sceneBuilder.get('Crystal Forge small').getBounds();
            return { x: box.centerX, y: box.centerY };
        });
        const canvas = (await page.locator('#game-container canvas').first().boundingBox())!;
        await page.touchscreen.tap(
            canvas.x + (building.x * canvas.width) / 1280,
            canvas.y + (building.y * canvas.height) / 720,
        );
        await waitForScene(page, forge);
        await expect(page.locator('.geode-forge')).toHaveAttribute('data-page', 'shelf');
        await tap('next');
        await tap('recipe-6');
        const resumed = (await saved(page)).geodeForge.work;
        expect(resumed.q).toEqual(work.q);
        expect(resumed.ids[0]).not.toBeNull();
        await expect(page.locator('[id^=bank-]')).toHaveCount(19);
        await snapshot(page, 'tablet-resumed');
    });
});

async function differentLevels(page: Page) {
    await page.evaluate(async () => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { PlacementInitializer } = await import('/src/systems/PlacementInitializer.ts');
        const state = GameStateManager.getInstance();
        state.loadSlot(1);
        PlacementInitializer.applyBandSelection('D', state);
        state.save();
        state.loadSlot(0);
    });
    await activateCoopSession(page);
}

test('one co-op victory credits each player with exactly their own first recipe', async ({ page }) => {
    await openSeededGame(page, true, {}, {}, { seenGuides: guides });
    await differentLevels(page);
    const first = getProductionWaveExpectation(1, 0, 'coop');
    await startArenaPreview(page, first.target);
    await startBattleFromPreview(page);
    await markBattleAttemptImperfect(page);
    await winBattleToVictory(page);
    const seen = new Set<string>();
    for (const [slot, expectedCost] of [5, 8].entries()) {
        const player = await saved(page, slot);
        const items = player.crystals.crystals;
        expect(items).toHaveLength(2);
        expect(items.reduce((total: number, c: any) => total + c.value, 0)).toBe(expectedCost);
        for (const c of items) {
            expect(c.mathoria).toBe(true);
            expect(c.ritualPetId).toBeUndefined();
            expect(seen.has(c.id)).toBe(false);
            seen.add(c.id);
        }
        expect(player.arena.encounterResults[first.target.encounterId].perfectWave).toBe(false);
    }
    await snapshot(page, 'coop-rewards');
});

test('co-op switches personal recipes and keeps reserved crystals separate', async ({ page }) => {
    await openSeededGame(
        page,
        true,
        { completedArenaLevels: [1] },
        { completedArenaLevels: [1] },
        { seenGuides: guides },
    );
    await differentLevels(page);
    await start(page, forge);
    await expect(page.locator('#recipe-0')).toHaveAttribute('aria-label', / 5$/);
    await click(page, 'recipe-0');
    await click(page, 'bank-1');
    await click(page, 'slot-0');
    await click(page, 'orders');
    await click(page, 'switch');
    await expect(page.locator('#recipe-0')).toHaveAttribute('aria-label', / 8$/);
    await snapshot(page, 'coop');
    expect((await saved(page, 1)).geodeForge.work).toBeUndefined();
    await click(page, 'switch');
    await expect(page.locator('#recipe-0')).toHaveAttribute('aria-label', / 5$/);
    await click(page, 'recipe-0');
    await expect(page.locator('#slot-0')).toHaveAttribute('aria-label', 'Vrátit 1');
});
