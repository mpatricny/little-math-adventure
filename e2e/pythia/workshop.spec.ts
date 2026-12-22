import { tap } from '../underwater/hands-on-helpers';
import type { Page } from 'playwright/test';
import {
    test,
    expect,
    openSeededGame,
    waitForScene,
    activateCoopSession,
    startArenaPreview,
    startBattleFromPreview,
    winBattleAndContinue,
} from '../arena/helpers/arena-harness';
import { getProductionWaveExpectation } from '../arena/helpers/production-encounters';
import catalog from '../../public/assets/data/puzzles/ritual-sites.json';
const workshop = 'PythiaWorkshopScene';
const game = '__LITTLE_MATH_GAME__';
const awake = '.pythia-atelier';
const petIds = catalog.sites.map((s) => s.petId);
const crystals = {
    crystals: petIds.map((id) => ({
        id: 'geode-' + id + '-5',
        tier: 'shard',
        value: 5,
        locked: false,
        mathoria: true,
        ritualPetId: id,
    })),
    maxCapacity: 60,
};
const fixture = {
    seenGuides: ['pythia.intro.v1'],
    coins: { copper: 13, silver: 0, gold: 0, pouch: 0 },
    mana: 3,
    unlockedPets: ['catacomb_creature_A'],
    crystals,
};
async function start(page: Page, key = workshop) {
    await page.evaluate(
        ({ game, key }) => {
            (window as any)[game].scene.getScenes(true).at(-1).scene.start(key);
        },
        { game, key },
    );
    await waitForScene(page, key);
}
async function state(page: Page) {
    return page.evaluate(
        (game) => (window as any)[game].scene.keys.PythiaWorkshopScene.gameState.getPlayer(),
        game,
    );
}
async function snap(page: Page, name: string) {
    await page.evaluate(
        (game) =>
            new Promise<void>((resolve) => (window as any)[game].events.once('poststep', () => resolve())),
        game,
    );
    await page.screenshot({ path: 'artifacts/pythia/' + name + '.jpg', quality: 92 });
}
async function view(page: Page, name: string) {
    await expect(page.locator(awake)).toHaveAttribute('data-page', name);
}
async function click(page: Page, id: string) {
    await page.locator(awake + ' #' + id).click();
}
async function turn(page: Page, solved: number, coop = false) {
    const stage = page.locator('.pythia-stage');
    const total = coop ? 6 : 3;
    await expect(stage).toHaveAttribute('data-solved', String(solved));
    await expect(stage).toHaveAttribute('data-total', String(total));
    await expect(stage).toHaveAttribute('data-phase', solved === total ? 'complete' : 'play');
    const owner = coop && solved % 2 ? 'moon' : 'sun';
    await expect(stage).toHaveAttribute('data-turn', solved === total ? '' : owner);
    if (coop && solved < total) {
        await expect(stage.locator('#owner-' + owner)).toHaveAttribute('aria-current', 'step');
        await expect(stage.locator('#owner-moon')).toBeDisabled();
        await expect(stage.locator('#owner-sun')).toBeDisabled();
        await expect.poll(() => stage.evaluate((el, activeId) => {
            const box = (id: string) => el.querySelector('#owner-' + id)!.getBoundingClientRect();
            const a = box(activeId), b = box(activeId === 'moon' ? 'sun' : 'moon');
            return a.width > b.width * 1.2 && a.right < b.left && a.top > b.bottom;
        }, owner)).toBe(true);
    } else if (coop) {
        await expect.poll(() => stage.evaluate(el => {
            const a = el.querySelector('#owner-sun')!.getBoundingClientRect();
            const b = el.querySelector('#owner-moon')!.getBoundingClientRect();
            return a.right < b.left && Math.abs(a.top - b.top) < 1 && Math.abs(a.width - b.width) < 1;
        })).toBe(true);
    } else {
        await expect(stage.locator('[id^="owner-"]')).toHaveCount(0);
    }
    await expect(stage.locator('#awaken')).toHaveAccessibleName(
        solved === total ? 'Mapa' : solved === total - 1 ? 'Probudit' : 'Ověřit',
    );
}
async function solve(page: Page, book = false, who = 0, wrong = false) {
    const history = (await state(page)).mathoriaRituals;
    const round = book ? history.lesson : history.ritual;
    const owner: any = book ? Object.values(round.owners)[0] : round.owners[round.series.order[who]];
    const { unknowns, solution } = owner.puzzle;
    const root = book ? '.pythia-atelier > .pythia-targets' : '.pythia-stage';
    for (const [i, key] of unknowns.entries()) {
        const val = wrong && !i ? (solution[key] === 1 ? 2 : 1) : solution[key];
        if (owner.answers[key] === val) continue;
        await page.locator(root + ' #slot-' + key.replace(':', '-')).click();
        if (owner.profile.max <= 10)
            await page.locator(root + ' #' + (book ? 'num' : 'answer-') + val).click();
        else await page.keyboard.type(String(val));
    }
    await click(page, book ? 'submit' : 'awaken');
}
async function musicSnapshot(page: Page) {
    return page.evaluate(async () => (await import('/src/audio/AudioDirector.ts')).gameAudio().snapshot());
}
test('a new visitor hears the available actions, a separate slow triangle and a guided turn', async ({ page }) => {
    await openSeededGame(page, false, {}, {}, { seenGuides: [], unlockedPets: ['slime_green'], mana: 0 });
    await page.mouse.click(10, 10);
    await page.evaluate(async () => {
        const audio = (await import('/src/audio/AudioDirector.ts')).gameAudio();
        audio.setVolume('voice', 0.001);
        await audio.unlock();
    });
    const lines = async () => (await musicSnapshot(page)).events
        .filter((e: { type: string; id: string }) => e.type === 'voice' && e.id.startsWith('vo.pythia.school.'))
        .map((e: { id: string }) => e.id.split('.').at(-1));
    await start(page);
    await expect(page.locator(awake + ' #learn')).toBeVisible();
    await expect.poll(lines).toEqual(['hello', 'later']);
    await click(page, 'learn');
    await expect(page.locator(awake + ' #returnDemo')).toBeVisible();
    const startTime = Date.now();
    const lesson = async () => (await state(page)).mathoriaRituals.lesson;
    const owner = async () => Object.values<any>((await lesson()).owners)[0];
    expect((await owner()).puzzle.givens).toEqual({ 'n:a': 2, 'r:red': 1 });
    await expect(page.locator(awake + ' #submit')).toHaveCount(0);
    await expect(page.locator(awake + ' #play')).toBeVisible({ timeout: 45_000 });
    expect(Date.now() - startTime).toBeGreaterThan(22_000);
    await expect.poll(lines).toEqual(['hello', 'later', 'one', 'two', 'three', 'direct', 'double', 'turn']);
    expect(await owner()).toMatchObject({ answers: {}, submissions: 0, assisted: true });
    expect((await state(page)).mana).toBe(0);
    await expect.poll(lines).toContain('tap');
    await click(page, 'slot-n-b');
    await click(page, 'num3');
    await click(page, 'close');
    await view(page, 'room');
    await click(page, 'learn');
    await expect(page.locator(awake + ' #play')).toBeVisible();
    expect((await owner()).answers).toEqual({ 'n:b': 3 });
    expect((await lines()).filter((line: string) => line === 'one')).toHaveLength(1);
    await solve(page, true);
    await view(page, 'reward');
    expect((await state(page)).mana).toBe(catalog.practiceMana);
    await click(page, 'next');
    await view(page, 'learn');
    expect((await lesson()).study.phase).toBe('independent');
    expect((await owner()).puzzle.givens).toEqual({ 'n:a': 3, 'r:red': 1 });
    expect((await owner()).assisted).toBe(false);
    await solve(page, true);
    await view(page, 'reward');
    await click(page, 'next');
    await view(page, 'learn');
    expect((await owner()).puzzle.givens).toEqual({ 'n:a': 0, 'r:red': 2 });
    await expect.poll(lines).toContain('changed');
});
test('In the Circle continues across a loop and the map restores the workshop score', async ({page}) => {
    await openSeededGame(page, false, {}, {}, {...fixture, mana:catalog.manaCost});
    await start(page);
    await view(page, 'room');
    const workshopTrack = 'm03_crystal_workshop', circle = 'm15_in_the_circle';
    const current = async () => (await musicSnapshot(page)).music;
    const time = async () => (await musicSnapshot(page)).decks.find((d: {id:string}) => d.id === circle)?.time ?? 0;
    await expect.poll(current).toBe(workshopTrack);
    await click(page, 'learn');
    await view(page, 'learn');
    await expect.poll(current).toBe(circle);
    await expect.poll(time).toBeGreaterThan(.3);
    await page.evaluate(async () => {
        const a = (await import('/src/audio/AudioDirector.ts')).gameAudio() as any;
        const audio = a.decks.find((d: {id:string}) => d.id === 'm15_in_the_circle').audio;
        if(!audio.loop) throw Error('In the Circle needs its own musical seam');
        audio.currentTime = audio.duration - .8;
    });
    await expect.poll(time).toBeGreaterThan(74);
    await expect.poll(time).toBeLessThan(3);
    await expect.poll(time).toBeGreaterThan(.2);
    expect((await musicSnapshot(page)).decks.filter((d:{id:string})=>d.id===circle)).toHaveLength(1);
    await click(page, 'close');
    await view(page,'room');await expect.poll(current).toBe(workshopTrack);
    await click(page, 'travel');
    await view(page, 'map');
    await click(page, 'enter');
    await view(page, 'ritual');await expect.poll(current).toBe(circle);
    expect((await musicSnapshot(page)).decks.filter((d:{id:string}) => d.id===circle)).toHaveLength(1);
    await click(page, 'back-map');
    await view(page, 'map');await expect.poll(current).toBe(workshopTrack);
});
test('first encounter, potion, book and portal', async ({ page }) => {
    await openSeededGame(page, false, {}, {}, fixture);
    await start(page);
    await view(page, 'room');
    await snap(page, 'room');
    await click(page, 'potion');
    await view(page, 'potion');
    await snap(page, 'potion');
    await click(page, 'buy');
    await expect.poll(async () => (await state(page)).coins.copper).toBe(8);
    await snap(page, 'potion-bought');
    await click(page, 'close');
    await click(page, 'guide');
    await view(page, 'guide');
    await snap(page, 'guide');
    await click(page, 'atlas');
    await view(page, 'map');
    await expect(page.locator('#enter')).toBeDisabled();
    await expect(page.locator('#pet6')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator(awake + ' > .pythia-targets')).not.toHaveAttribute('inert', '');
    await snap(page, 'map');
    await click(page, 'getMana');
    await view(page, 'learn');
    await click(page, 'returnDemo');
    await expect(page.locator(awake + ' #play')).toBeVisible();
    await snap(page, 'lesson');
    await solve(page, true, 0, true);
    await expect
        .poll(
            async () => Object.values<any>((await state(page)).mathoriaRituals.lesson.owners)[0].submissions,
        )
        .toBe(1);
    expect((await state(page)).mana).toBe(3);
    await snap(page, 'lesson-wrong');
    await solve(page, true);
    await view(page, 'reward');
    await snap(page, 'reward');
    expect((await state(page)).mana).toBe(4);
    await click(page, 'close');
    await view(page, 'map');
    await snap(page, 'map-ready');
    await click(page, 'enter');
    await view(page, 'ritual');
    await snap(page, 'den');
    await solve(page, false, 0, true);
    await snap(page, 'den-wrong');
    await turn(page, 0);
    await solve(page);
    await turn(page, 1);
    expect((await state(page)).mana).toBe(catalog.manaCost);
    await snap(page, 'den-one');
    const middle = (await state(page)).mathoriaRituals.ritual;
    await click(page, 'back-map');
    await view(page, 'map');
    await expect(page.locator('#enter')).toBeEnabled();
    await click(page, 'enter');
    await view(page, 'ritual');
    await turn(page, 1);
    expect((await state(page)).mathoriaRituals.ritual).toEqual(middle);
    await click(page, 'help');
    await expect(page.locator('.pythia-stage')).toHaveAttribute('data-phase', 'demo');
    await click(page, 'help');
    await turn(page, 1);
    await solve(page);
    await turn(page, 2);
    expect((await state(page)).mathoriaRituals.completed).toEqual([]);
    expect((await state(page)).mana).toBe(catalog.manaCost);
    await snap(page, 'den-two');
    await solve(page);
    await turn(page, 3);
    await expect.poll(async () => (await state(page)).mana).toBe(0);
    await page.waitForTimeout(1800);
    await snap(page, 'den-done');
    await click(page, 'awaken');
    await view(page, 'map');
    await snap(page, 'map-done');
    expect((await state(page)).mathoriaRituals.completed[0].siteId).toBe('fox-den');
});

async function gateOpen(page: Page) {
    return page.evaluate(
        (game) => (window as any)[game].scene.keys.TownScene.sceneBuilder.get('arrow forest').visible,
        game,
    );
}
async function hitScene(page: Page, sceneKey: string, id: string) {
    const target = await page.evaluate(
        ({ game, sceneKey, id }) => {
            const object = (window as any)[game].scene.keys[sceneKey].sceneBuilder.get(id);
            const box = object.getBounds();
            return { x: box.centerX, y: box.centerY };
        },
        { game, sceneKey, id },
    );
    const box = (await page.locator('#game-container canvas').first().boundingBox())!;
    await page.mouse.click(box.x + (target.x * box.width) / 1280, box.y + (target.y * box.height) / 720);
}
async function keepSave(page: Page) {
    await page.evaluate(() => sessionStorage.setItem('lma-e2e-preserve-saves', 'true'));
    await page.reload();
    await waitForScene(page, 'MenuScene');
}
test.describe('tablet', () => {
    test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });
    test('In the Circle follows the three-crystal offering through the guardian awakening', async ({page}) => {
        await openSeededGame(page, false, {}, {}, fixture);
        await page.evaluate(async () => {
            const {JourneySystem} = await import('/src/systems/JourneySystem.ts');
            JourneySystem.getInstance().startRoomJourney('verdant_forest', 'guardian_lair', true);
        });
        const music = async () => (await musicSnapshot(page)).music;
        await start(page, 'GuardianLairScene');
        await expect.poll(music).toBe('m04_forest');
        await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.GuardianLairScene.openRitual());
        await expect.poll(music).toBe('m15_in_the_circle');
        await page.waitForTimeout(800);
        const taps = await page.evaluate(() => {
            const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuardianLairScene;
            const {values, target} = scene.puzzleInstance.payload;
            const point = ({x,y}:{x:number,y:number}) => ({x,y});
            for (let a = 0; a < values.length; a++)
                for (let b = a + 1; b < values.length; b++)
                    for (let c = b + 1; c < values.length; c++)
                        if (values[a] + values[b] + values[c] === target)
                            return [...[a,b,c].map(i=>point(scene.altar.crystals[i].root)),point(scene.altar.button)];
            throw Error('A ritual must have a valid crystal offering');
        });
        for (const [i,p] of taps.entries()) {
            await tap(page,p.x,p.y);
            if (i<3) {
                await expect.poll(() => page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene
                    .keys.GuardianLairScene.altar.crystals.filter((crystal:{selected:boolean})=>crystal.selected).length)).toBe(i+1);
            }
        }
        await expect.poll(music).toBe('m06_guardian');
    });
    test('all seven, final beam, reload and forest via the real village exit', async ({ page }) => {
        test.setTimeout(220_000);
        const cost = catalog.manaCost,
            count = catalog.sites.length;
        const buildings = ['arena-building', 'shop', 'Crystal Forge small', 'witch', 'guild'];
        await openSeededGame(
            page,
            false,
            { completedArenaLevels: [1, 2] },
            {},
            {
                ...fixture,
                mana: cost * count,
                townProgress: {
                    unlockedBuildings: buildings,
                    revealedBuildings: buildings,
                    visitedBuildings: buildings,
                    totalWavesCompleted: 10,
                    wavesAfterForgeUnlock: 4,
                },
            },
            {},
            '/?renderer=canvas',
        );
        await start(page, 'TownScene');
        await expect.poll(() => gateOpen(page)).toBe(false);
        await hitScene(page, 'TownScene', 'witch');
        await view(page, 'room');
        await snap(page, 'tablet-room');
        await page.locator('#travel').tap();
        await view(page, 'map');
        await snap(page, 'tablet-map');
        for (const [i, site] of catalog.sites.entries()) {
            if ((await page.locator(awake).getAttribute('data-site')) !== site.id)
                await page.locator('#pet' + site.prop).tap();
            await expect(page.locator(awake)).toHaveAttribute('data-site', site.id);
            await expect(page.locator('#enter')).toBeEnabled();
            await page.locator('#enter').tap();
            await view(page, 'ritual');
            await expect.poll(async () => (await musicSnapshot(page)).music).toBe('m15_in_the_circle');
            await snap(page, 'tablet-' + site.id);
            for (let n = 0; n < 3; n++) {
                await turn(page, n);
                const player = await state(page);
                expect(player.mathoriaRituals.completed).toHaveLength(i);
                expect(player.mana).toBe((count - i) * cost);
                if (i === 0 && n) await snap(page, 'tablet-spring-' + n);
                await solve(page);
            }
            await turn(page, 3);
            await expect.poll(async () => (await state(page)).mathoriaRituals.completed.length).toBe(i + 1);
            expect((await state(page)).mana).toBe((count - i - 1) * cost);
            await page.locator('#awaken').tap();
            await view(page, 'map');
            await expect.poll(async () => (await musicSnapshot(page)).music).toBe('m03_crystal_workshop');
            if (i === 1 || i === 5) await snap(page, 'tablet-' + (i + 1) + '-sites');
            if (i === 5) {
                await click(page, 'exitMap');
                await view(page, 'room');
                await click(page, 'leave');
                await waitForScene(page, 'TownScene');
                expect(await gateOpen(page)).toBe(false);
                await start(page);
                await view(page, 'room');
                await click(page, 'travel');
                await view(page, 'map');
            }
        }
        await expect(page.locator('#village')).toBeVisible();
        await page.waitForTimeout(4250);
        await snap(page, 'tablet-final');
        const p = await state(page);
        expect(p.crystals.crystals).toHaveLength(crystals.crystals.length);
        expect(p.storyProgress?.hasClaimedForestCrystal).toBeFalsy();
        await click(page, 'village');
        await waitForScene(page, 'TownScene');
        await expect.poll(() => gateOpen(page)).toBe(true);
        await snap(page, 'village-open');
        await keepSave(page);
        await start(page, 'TownScene');
        await expect.poll(() => gateOpen(page)).toBe(true);
        await hitScene(page, 'TownScene', 'arrow forest');
        await waitForScene(page, 'ForestAdventureStartScene');
        await snap(page, 'tablet-gate-short');
        // All rituals open the road. They do not pay for supplies.
        await expect
            .poll(() =>
                page.evaluate(
                    (game) =>
                        (window as any)[game].scene.keys.ForestAdventureStartScene.sceneBuilder.get(
                            'Arrow-forest',
                        ).alpha,
                    game,
                ),
            )
            .toBeCloseTo(0.3);
    });
});

async function saved(page: Page, index: number) {
    return page.evaluate(
        (i) => JSON.parse(localStorage.getItem('littleMathAdventure_slot_' + i)!).player,
        index,
    );
}
test('co-op keeps both webs and credits the right player even across reload', async ({ page }) => {
    page.on('pageerror', (error) => console.log(error.stack));
    const sponsor = { ...fixture, mana: catalog.manaCost };
    await openSeededGame(page, true, {}, {}, sponsor, { ...fixture, mana: 9 });
    await page.evaluate(async () => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { PlacementInitializer } = await import('/src/systems/PlacementInitializer.ts');
        const state = GameStateManager.getInstance();
        state.loadSlot(1);
        PlacementInitializer.applyBandSelection('E', state);
        state.save();
        state.loadSlot(0);
    });
    await activateCoopSession(page);
    await start(page);
    await view(page, 'room');
    await snap(page, 'coop-room');
    await click(page, 'travel');
    await view(page, 'map');
    await click(page, 'enter');
    await view(page, 'ritual');
    await snap(page, 'coop-first');
    const musicBeforeSwap = (await musicSnapshot(page)).events.filter((e: {type:string}) => e.type==='music');
    expect(musicBeforeSwap.at(-1)?.id).toBe('m15_in_the_circle');
    const before = (await state(page)).mathoriaRituals.ritual;
    const owners = before.series.order.map((id: string) => before.owners[id]);
    expect(owners.map((o: any) => o.profile.max)).toEqual([5, 20]);
    await turn(page, 0, true);
    await solve(page);
    expect((await state(page)).mana).toBe(catalog.manaCost);
    expect((await state(page)).mathoriaRituals.completed).toEqual([]);
    await turn(page, 1, true);
    await snap(page, 'coop-second');
    expect((await musicSnapshot(page)).events.filter((e: {type:string}) => e.type==='music')).toEqual(musicBeforeSwap);
    const key = owners[1].puzzle.unknowns[0];
    await click(page, 'slot-' + key.replace(':', '-'));
    await page.keyboard.type('12');
    await expect
        .poll(
            async () => (await saved(page, 0)).mathoriaRituals.ritual.owners[owners[1].ownerId].answers[key],
        )
        .toBe(12);
    await keepSave(page);
    await activateCoopSession(page);
    await start(page);
    await click(page, 'travel');
    await click(page, 'enter');
    await view(page, 'ritual');
    const resumed = (await state(page)).mathoriaRituals.ritual;
    expect(resumed.id).toBe(before.id);
    expect(resumed.owners[owners[0].ownerId].completed).toBe(true);
    expect(resumed.owners[owners[1].ownerId].answers[key]).toBe(12);
    for (let n = 1; n < 6; n++) {
        await turn(page, n, true);
        expect((await saved(page, 0)).mana).toBe(catalog.manaCost);
        for (const slot of [0, 1])
            expect((await saved(page, slot)).mathoriaRituals?.completed ?? []).toEqual([]);
        if (n === 5) {
            await solve(page, false, 1, true);
            await turn(page, 5, true);
            expect((await saved(page, 0)).mana).toBe(catalog.manaCost);
            await snap(page, 'coop-sixth-retry');
        }
        await solve(page, false, n % 2);
    }
    await turn(page, 6, true);
    await expect.poll(async () => (await saved(page, 0)).mana).toBe(0);
    expect((await saved(page, 1)).mana).toBe(9);
    for (const slot of [0, 1]) {
        const player = await saved(page, slot);
        expect(player.mathoriaRituals.completed).toEqual([{ siteId: 'fox-den', roundId: before.id }]);
        expect(player.puzzleProgress.results.number_web.attempts).toHaveLength(3);
        expect(player.puzzleProgress.results.number_web.attempts[2].firstCorrect).toBe(slot === 0);
    }
    await click(page, 'awaken');
    await view(page, 'map');
    await click(page, 'exitMap');
    await view(page, 'room');
    await click(page, 'switch');
    await expect.poll(async () => (await state(page)).name).toBe('Borek');
    await click(page, 'learn');
    await view(page, 'learn');
    await click(page, 'returnDemo');
    await expect(page.locator(awake + ' #play')).toBeVisible();
    await snap(page, 'coop-lesson');
    await solve(page, true);
    await view(page, 'reward');
    expect((await saved(page, 1)).mana).toBe(9 + catalog.practiceMana);
    expect((await saved(page, 0)).mana).toBe(0);
});

test('a finished map is immediately usable in Canvas and returns to the village', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await openSeededGame(
        page,
        false,
        {},
        {},
        {
            ...fixture,
            ownedPets: petIds,
            mathoriaRituals: {
                version: 1,
                lessons: 0,
                recentWebs: [],
                completed: catalog.sites.map((s) => ({ siteId: s.id, roundId: 'done-' + s.id })),
            },
        },
        {},
        '/?renderer=canvas',
    );
    await start(page);
    await click(page, 'travel');
    await view(page, 'map');
    await snap(page, 'complete');
    await click(page, 'village');
    await waitForScene(page, 'TownScene');
    await expect.poll(() => gateOpen(page)).toBe(true);
    await snap(page, 'village-open');
    await keepSave(page);
    await start(page, 'TownScene');
    await expect.poll(() => gateOpen(page)).toBe(true);
    await hitScene(page, 'TownScene', 'arrow forest');
    await waitForScene(page, 'ForestAdventureStartScene');
});

test('only rescued creatures appear and a locked or mismatched gem never admits the player', async ({
    page,
}) => {
    const inventory = {
        maxCapacity: 60,
        crystals: [
            { id: 'wrong', tier: 'fragment', value: 1, locked: false },
            { id: 'locked', tier: 'shard', value: 1, locked: true },
        ],
    };
    await openSeededGame(page, false, {}, {}, { ...fixture, mana: 8, unlockedPets: [], crystals: inventory });
    await start(page);
    await click(page, 'guide');
    await view(page, 'guide');
    await expect(page.locator(awake + ' #companion')).toHaveCount(0);
    await snap(page, 'book-empty');
    await click(page, 'atlas');
    await view(page, 'map');
    await expect(page.locator('#enter')).toBeDisabled();
    await expect(page.locator('[aria-label="Neobjevený domov"]')).toHaveCount(catalog.sites.length);
    await expect(page.locator(awake + ' > .pythia-targets')).not.toHaveAttribute('inert', '');
    await snap(page, 'map-empty');
    await page.evaluate(async (game) => {
        const { recordDefeatedEnemy } = await import('/src/systems/EnemyUnlockSystem.ts');
        const s = (window as any)[game].scene.keys.PythiaWorkshopScene;
        recordDefeatedEnemy(
            s.gameState.getPlayer(),
            s.cache.json.get('enemies').find((e: any) => e.id === 'slime_green'),
            s.cache.json.get('pets'),
        );
        s.gameState.save();
    }, game);
    await keepSave(page);
    await start(page);
    await click(page, 'guide');
    await view(page, 'guide');
    await expect(page.locator(awake + ' #home')).toBeVisible();
    await expect(page.locator(awake + ' #following')).toHaveCount(0);
    await click(page, 'atlas');
    await view(page, 'map');
    await expect(page.locator('#pet0')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[aria-label="Neobjevený domov"]')).toHaveCount(catalog.sites.length - 1);
    await expect(page.locator('#enter')).toBeDisabled();
    await expect(page.locator(awake + ' > .pythia-targets')).not.toHaveAttribute('inert', '');
    await snap(page, 'map-locked');
    await click(page, 'getCrystal');
    await view(page, 'guide');
    expect((await state(page)).mathoriaRituals.ritual).toBeUndefined();
    expect((await state(page)).mana).toBe(8);
});

test('a rescued fox joins immediately but still needs a personal crystal for the den', async ({ page }) => {
    await openSeededGame(
        page,
        false,
        {},
        {},
        { ...fixture, mana: 8, crystals: { crystals: [], maxCapacity: 60 } },
    );
    await start(page);
    await click(page, 'guide');
    await expect(page.locator('#companion')).toHaveCount(0);
    expect((await state(page)).activePet).toBe('pet_catacomb_A');
    expect((await state(page)).ownedPets).toEqual(['pet_catacomb_A']);
    await click(page, 'atlas');
    await view(page, 'map');
    await expect(page.locator('#enter')).toBeDisabled();
    expect((await state(page)).mana).toBe(8);
});

test('B can lead both to the forest without opening a permanent solo pass on A', async ({ page }) => {
    const funds = { copper: 50, silver: 0, gold: 0, pouch: 0 };
    const all = {
        version: 1,
        lessons: 0,
        recentWebs: [],
        completed: catalog.sites.map((s) => ({ siteId: s.id, roundId: 'done-' + s.id })),
    };
    await openSeededGame(
        page,
        true,
        {},
        {},
        { ...fixture, coins: funds },
        { ...fixture, coins: funds, mathoriaRituals: all },
    );
    await activateCoopSession(page);
    await start(page, 'TownScene');
    await expect.poll(() => gateOpen(page)).toBe(true);
    await hitScene(page, 'TownScene', 'arrow forest');
    await waitForScene(page, 'ForestAdventureStartScene');
    await hitScene(page, 'ForestAdventureStartScene', 'Arrow-forest');
    await waitForScene(page, 'ForestRoomScene');
    for (const index of [0, 1]) expect((await saved(page, index)).coins.copper).toBe(0);
    expect((await saved(page, 0)).townProgress.visitedBuildings).not.toContain('forest-exit');
    await keepSave(page);
    await start(page, 'TownScene');
    expect(await gateOpen(page)).toBe(false);
    expect((await saved(page, 1)).mathoriaRituals.completed).toEqual(all.completed);
});

test('two partial maps and a high arena level cannot bypass the gate', async ({ page }) => {
    const route = (list: typeof catalog.sites) => ({
        version: 1,
        lessons: 0,
        recentWebs: [],
        completed: list.map((s) => ({ siteId: s.id, roundId: 'done-' + s.id })),
    });
    const party = { ...fixture, coins: { copper: 100, silver: 0, gold: 0, pouch: 0 } };
    const arena = { arenaLevel: 3, completedArenaLevels: [1, 2] };
    await openSeededGame(
        page,
        true,
        arena,
        arena,
        { ...party, mathoriaRituals: route(catalog.sites.slice(0, 5)) },
        { ...party, mathoriaRituals: route(catalog.sites.slice(5)) },
    );
    await activateCoopSession(page);
    await start(page, 'TownScene');
    expect(await gateOpen(page)).toBe(false);
    // Also cover direct entry and the lower-level start function.
    await start(page, 'ForestAdventureStartScene');
    const blocked = await page.evaluate((game) => {
        const s = (window as any)[game].scene.keys.ForestAdventureStartScene;
        return {
            alpha: s.sceneBuilder.get('Arrow-forest').alpha,
            check: s.journeySystem.canStartJourney(s.journeyConfig),
            started: s.journeySystem.startRoomJourney(s.journeyConfig.id, 'forest_edge'),
        };
    }, game);
    expect(blocked).toEqual({ alpha: 0.3, check: { canStart: false, reason: 'rituals' }, started: false });
    await snap(page, 'gate-locked');
});

test('the book supports tap, overwrite, erase, demo, keyboard entry and a new signed page', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await openSeededGame(page, false, {}, {}, fixture, {}, '/?renderer=canvas');
    const learn = async (band: string) => {
        await page.evaluate(async (band) => {
            const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
            const { PlacementInitializer } = await import('/src/systems/PlacementInitializer.ts');
            const state = GameStateManager.getInstance();
            PlacementInitializer.applyBandSelection(band, state);
            state.save();
        }, band);
        await start(page);
        await click(page, 'learn');
        await view(page, 'learn');
    };
    const student = async () => Object.values<any>((await state(page)).mathoriaRituals.lesson.owners)[0];
    await learn('C');
    await click(page, 'returnDemo');
    expect((await student()).profile.max).toBe(10);
    await click(page, 'slot-n-b');
    await click(page, 'num10');
    expect((await student()).answers['n:b']).toBe(10);
    await click(page, 'slot-n-b');
    await click(page, 'num3');
    expect((await student()).answers['n:b']).toBe(3);
    await solve(page, true);
    await view(page, 'reward');
    await click(page, 'close');
    await click(page, 'leave');
    await waitForScene(page, 'TownScene');
    await learn('E');
    const first = await student();
    expect(first.profile.max).toBe(20);
    const input = first.puzzle.unknowns[0],
        slot = 'slot-' + input.replace(':', '-');
    await click(page, slot);
    await page.keyboard.type('12');
    await page.keyboard.press('Backspace');
    await click(page, 'num3');
    expect((await student()).answers[input]).toBe(13);
    await click(page, 'play');
    await click(page, 'returnDemo');
    expect((await student()).answers[input]).toBe(13);
    expect((await student()).submissions).toBe(0);
    await solve(page, true);
    await view(page, 'reward');
    await click(page, 'next');
    await view(page, 'learn');
    expect((await student()).instanceId).not.toBe(first.instanceId);
    expect((await student()).answers).toEqual({});
    expect((await saved(page, 0)).mana).toBe(fixture.mana + 2 * catalog.practiceMana);
});

test('wave one reveals just the rescued slime and yields loose pieces only', async ({ page }) => {
    await openSeededGame(page, false, {}, {}, { seenGuides: ['arena.free.v1', 'pythia.intro.v1'], mana: 3 });
    const first = getProductionWaveExpectation(1, 0, 'solo');
    await startArenaPreview(page, first.target);
    await startBattleFromPreview(page);
    // Use the harness victory to test the actual reward, save and rescue paths.
    await winBattleAndContinue(page);
    await keepSave(page);
    const player = await saved(page, 0);
    expect(player.arena.completedArenaLevels).toEqual([]);
    expect(player.townProgress.totalWavesCompleted).toBe(1);
    expect(player.ownedPets).toEqual([]);
    expect(player.unlockedPets).toContain('slime_green');
    await start(page);
    await click(page, 'guide');
    await expect(page.locator(awake + ' #home')).toHaveAttribute('aria-label', catalog.sites[0].name);
    await expect(page.locator(awake + ' #following')).toHaveCount(0);
    await click(page, 'atlas');
    await view(page, 'map');
    await expect(page.locator('#enter')).toBeDisabled();
    expect(player.crystals.crystals.slice(0, 2).map((c: any) => c.value)).toEqual([1, 4]);
    expect(player.crystals.crystals.every((c: any) => c.mathoria && !c.ritualPetId)).toBe(true);
    expect((await saved(page, 0)).mana).toBe(player.mana);
});
