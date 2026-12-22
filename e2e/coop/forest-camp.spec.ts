import type { Page } from 'playwright/test';
import { test, expect, openSeededGame, waitForScene, activateCoopSession,
    winBattleToVictory, markBattleAttemptImperfect } from '../arena/helpers/arena-harness';
import rooms from '../../public/assets/data/forest-rooms.json';
import encounters from '../../public/assets/data/encounters.json';

const camp = 'ForestCampScene';
const chestGold = rooms.rooms.forest_camp.objects.find(o => o.id === 'chest_simple')!.reward!.gold;
const partyKey = 'with:camp-B';

async function point(page: Page, x: number, y: number): Promise<[number, number]> {
    const box = (await page.locator('canvas').first().boundingBox())!;
    return [box.x + x * box.width / 1280, box.y + y * box.height / 720];
}

async function press(page: Page, x: number, y: number, touch = false) {
    const [left, top] = await point(page, x, y);
    if (touch) await page.touchscreen.tap(left, top);
    else await page.mouse.click(left, top, { delay: 50 });
}

async function capture(page: Page, label: string) {
    await page.screenshot({ path: test.info().outputPath(label + '.png') });
}

async function snapshot(page: Page) {
    return page.evaluate(async () => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { ProgressionSystem } = await import('/src/systems/ProgressionSystem.ts');
        const { JourneySystem } = await import('/src/systems/JourneySystem.ts');
        const { CoopSessionManager } = await import('/src/systems/CoopSessionManager.ts');
        const { gameAudio } = await import('/src/audio/AudioDirector.ts');
        const game = (window as any).__LITTLE_MATH_GAME__;
        const scene = game.scene.keys.ForestCampScene;
        const journey = JourneySystem.getInstance();
        const player = GameStateManager.getInstance().getPlayer();
        const audio = gameAudio().snapshot();
        const saves = [0, 1].map(i => JSON.parse(localStorage.getItem('littleMathAdventure_slot_' + i) ?? 'null')?.player);
        return {
            renderer: game.renderer.type,
            active: game.scene.getScenes(true).map((s: any) => s.scene.key),
            activeSeat: CoopSessionManager.getInstance().getActivePlayer(),
            hp: player.hp, coins: player.coins, saved: saves.map(p => p && ({
                hp: p.hp, maxHp: p.maxHp, coins: p.coins, mana: p.mana, potions: p.potions, crystals: p.crystals,
                value: ProgressionSystem.getTotalCoinValue(p.coins),
                camps: p.forestCamps, guest: p.forestGuestRewards, status: p.status,
            })),
            waypoint: journey.getTownReturnWaypoint('verdant_forest'),
            run: journey.getJourneyState(), lit: scene.fireLit, opened: scene.opened,
            ambient: audio.ambience, music: audio.music, sounds: audio.events.map(e => e.id),
            controls: [...scene.targets.entries()].filter(([, h]: any) => h.input?.enabled).map(([k]: any) => k).sort(),
        };
    });
}

async function seed(page: Page, coop: boolean, direct = false, beforeWalk?: () => Promise<void>) {
    if (coop) await page.setViewportSize({ width: 1024, height: 768 });
    const hero = {
        gameplayProfileId: 'camp-A', hp: 7, mana: 12, activePet: 'pet_catacomb_A', ownedPets: ['pet_catacomb_A'],
        mathoriaRituals: { version: 1, legacyForest: true, completed: [], lessons: 0, recentWebs: [] },
    };
    await openSeededGame(page, coop, {}, {}, hero, { ...hero, hp: 11, gameplayProfileId: 'camp-B' },
        coop ? '/?renderer=canvas' : '/');
    await page.evaluate(async ({ coop, direct }) => {
        sessionStorage.setItem('lma-e2e-preserve-saves', 'true');
        const { JourneySystem } = await import('/src/systems/JourneySystem.ts');
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { CoopSessionManager } = await import('/src/systems/CoopSessionManager.ts');
        const game = GameStateManager.getInstance();
        if (coop) CoopSessionManager.getInstance().startSession(0, 1);
        else game.loadSlot(0);
        const j = JourneySystem.getInstance();
        j.startRoomJourney('verdant_forest', 'forest_edge', true);
        j.setObjectState('forest_riddle', 'bridge_riddle', { interacted: true, completed: true });
        j.setObjectState('deep_forest', 'mushroom_2', { interacted: true, defeated: true });
        game.getPlayer().hp = 7;
        game.save();
        const g = (window as any).__LITTLE_MATH_GAME__;
        g.scene.keys.MenuScene.scene.start(direct ? 'ForestCampScene' : 'ForestRoomScene',
            { roomId: direct ? 'forest_camp' : 'deep_forest', fromDirection: 'left' });
    }, { coop, direct });
    if (!direct) {
        await waitForScene(page, 'ForestRoomScene');
        await beforeWalk?.();
        const sign = await page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestRoomScene;
            const arrow = s.children.getByName('trail-deep_forest-right');
            return { x: arrow.x, y: arrow.y };
        });
        await press(page, sign.x, sign.y, coop);
    }
    await waitForScene(page, camp);
}

async function reloadParty(page: Page, coop: boolean, destination: string) {
    await page.reload();
    await waitForScene(page, 'MenuScene');
    if (coop) await activateCoopSession(page, destination);
    else {
        await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene
            .start('MenuNewScene', { selectedSlotIndex: 0 }));
        await waitForScene(page, 'MenuNewScene');
        await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuNewScene.onLoadClicked());
        await waitForScene(page, destination);
    }
}

async function waitLit(page: Page) {
    await page.waitForFunction(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCampScene;
        return s.fireLit && s.town?.alpha >= .99;
    });
}

for (const coop of [false, true]) {
    test.describe(coop ? 'tablet co-op Canvas' : 'solo desktop WebGL', () => {
        test.use({ hasTouch: coop });
        test('wood only, one spoken save, tent, pouch, direct town visit and persistent return', async ({ page }) => {
            await seed(page, coop);
            const first = await snapshot(page);
            expect(first).toMatchObject({ lit: false, controls: ['fire'], hp: 7, ambient: 'amb.camp.night', music: null });
            expect(first.renderer).toBe(coop ? 1 : 2);
            const key = coop ? partyKey : 'solo';
            expect(first.saved[0].camps[key].unlockedWaypoints).toEqual([]);
            for (const [x, y] of [[443, 407], [1075, 463], [697, 428], [86, 625], [1131, 239], [156, 63]]) {
                await press(page, x, y, coop);
            }
            expect(await snapshot(page)).toMatchObject({ lit: false, opened: false, hp: 7, active: [camp] });
            await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCampScene.light.hand.alpha > .75)
                .catch(async error => {
                    const state = await page.evaluate(() => {
                        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCampScene;
                        return { age: s.light.age, focus: s.hover, menu: s.hud.isMenuOpen(), book: s.hud.isBookOpen(),
                            fps: s.game.loop.actualFps, paused: s.game.isPaused, hidden: document.hidden };
                    });
                    throw new Error('Missing wood hint ' + JSON.stringify(state), { cause: error });
                });
            await capture(page, '01-arrival');
            // Touch geometry is independent of sprite transparency, motion or portrait layers.
            const bounds = await page.evaluate(() => {
                const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCampScene;
                return Array.from(s.targets.values(), (h: any) => [h.x, h.y, h.width, h.height]);
            });
            for (const [x, y, w, h] of bounds) {
                expect(Math.min(w, h) * (coop ? .8 : 1)).toBeGreaterThanOrEqual(44);
                expect(x - w / 2).toBeGreaterThan(0);
                expect(y + h / 2).toBeLessThan(720);
            }
            for (const [i, [x, y, w, h]] of bounds.entries()) {
                for (const [u, v, a, b] of bounds.slice(i + 1)) {
                    expect(Math.abs(x - u) >= (w + a) / 2 || Math.abs(y - v) >= (h + b) / 2).toBe(true);
                }
            }
            await press(page, 698, 511, coop);
            await press(page, 698, 511, coop);
            await waitLit(page);
            await expect.poll(async () => (await snapshot(page)).sounds.filter(s => s.startsWith('vo.camp.')))
                .toEqual(['vo.camp.girl']);
            expect(await snapshot(page)).toMatchObject({
                controls: ['chest', 'tent', 'town'], hp: 7, lit: true, ambient: 'amb.camp', music: 'm07_rest',
                run: { lastSavePoint: { room: 'forest_camp', hp: 7 }, unlockedWaypoints: ['forest_camp'] },
            });
            await capture(page, '02-lit');
            if (!coop) {
                await page.mouse.move(...await point(page, 476, 407));
                await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCampScene.light.seam.alpha > .9);
                await capture(page, '03-hover');
                await page.mouse.down();
                await page.waitForTimeout(150);
                await capture(page, '04-pressed');
                await page.mouse.move(...await point(page, 214, 275));
                await page.mouse.up();
                await page.waitForTimeout(200);
                await capture(page, '05-out');
                expect((await snapshot(page)).hp).toBe(7);
            }
            await press(page, 446, 408, coop);
            await press(page, 446, 408, coop);
            // Read positions in the animation frame itself. Encoding a screenshot on a
            // busy machine can take longer than the remainder of the heart animation.
            const trails = await (await page.waitForFunction(() => {
                const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCampScene;
                const first = s.children.getByName('campHeart');
                if (!first || first.y > 241) return false;
                return { check: !!s.children.getByName('campHealthy'),
                    x: s.children.list.filter((item: any) => item.name === 'campHeart').map((item: any) => item.x) };
            })).jsonValue();
            if (!trails) throw Error('Heart animation did not start');
            await capture(page, '06-hearts');
            expect(trails.check).toBe(false);
            expect(trails.x).toHaveLength(coop ? 8 : 4);
            if (coop) expect(Math.max(...trails.x.slice(0, 4))).toBeLessThan(Math.min(...trails.x.slice(4)));
            const rested = await snapshot(page);
            expect(rested.run?.lastSavePoint).toMatchObject(coop ? { hp: 20, hpB: 20 } : { hp: 20 });
            expect(rested.saved[0].hp).toBe(20);
            if (coop) expect(rested.saved[1].hp).toBe(20);
            await page.waitForFunction(() => !(window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCampScene.healing);
            await press(page, 504, 454, coop);
            await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCampScene.children.getByName('campHealthy'));
            await capture(page, '07-healthy');
            await press(page, 1075, 446, coop);
            await press(page, 1075, 446, coop);
            await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCampScene.opened);
            await page.waitForTimeout(550);
            await capture(page, '08-chest');
            const chest = await snapshot(page);
            expect(chest.run?.totalGold).toBe(chestGold);
            expect(chest.coins).toEqual(first.coins);
            expect(chest.controls).toEqual(['tent', 'town']);
            expect(chest.sounds.filter(s => s === 'camp.ignite' || s === 'camp.rest' || s === 'camp.chest'))
                .toEqual(['camp.ignite', 'camp.rest', 'camp.chest']);
            await press(page, 86, 625, coop);
            await waitForScene(page, 'TownScene');
            const town = await snapshot(page);
            expect(town).toMatchObject({ run: null, waypoint: 'forest_camp', coins: first.coins });
            expect(town.saved[0].camps[key].camp.inTown).toBe(true);
            if (coop) expect(town.saved[1].camps).toBeUndefined();
            await reloadParty(page, coop, 'TownScene');
            await page.waitForTimeout(550);
            await capture(page, '09-town');
            // Even a completely empty purse must go straight back to the lit camp.
            await press(page, 1193, 558, coop);
            await waitForScene(page, camp);
            await waitLit(page);
            await capture(page, '10-back');
            const back = await snapshot(page);
            expect(back).toMatchObject({ lit: true, opened: true, waypoint: null, coins: first.coins, activeSeat: 'A' });
            expect(back.run?.camp?.runId).toBe(chest.run?.camp?.runId);
            expect(back.run?.totalGold).toBe(chestGold);
            await reloadParty(page, coop, camp);
            await waitLit(page);
            const loaded = await snapshot(page);
            expect(loaded.lit && loaded.opened).toBe(true);
            expect(loaded.sounds.filter(s => s.startsWith('vo.camp.'))).toEqual([]);
            expect(loaded.run?.camp?.runId).toBe(chest.run?.camp?.runId);
            // Repeat in a single session. Neither Phaser scene may keep input disabled after shutdown.
            for (let visit = 0; visit < 2; visit++) {
                await press(page, 86, 625, coop);
                await waitForScene(page, 'TownScene');
                const pin = await page.evaluate(() => {
                    const town = (window as any).__LITTLE_MATH_GAME__.scene.keys.TownScene;
                    const marker = town.sceneBuilder.get('campReturnPin');
                    return { x: marker.x, y: marker.y };
                });
                await press(page, pin.x, pin.y, coop);
                await waitForScene(page, camp);
                await waitLit(page);
                expect((await snapshot(page)).run).toMatchObject({
                    camp: { runId: chest.run?.camp?.runId, attempt: 1 }, totalGold: chestGold,
                });
            }
        });
    });
}

test('a late town image keeps the camp alive until the trip can finish', async ({ page }) => {
    await seed(page, false, true);
    await press(page, 697, 514);
    await waitLit(page);
    // Keep this deterministic even on a fast connection. Stop speculative work
    // and leave a single town-only image for the foreground loader.
    await page.evaluate(async () => {
        const { assetPreparation } = await import('/src/loading/AssetPreparation.ts');
        assetPreparation((window as any).__LITTLE_MATH_GAME__).entering('TownScene');
    });
    await page.waitForFunction(() => !(window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCampScene.load.isLoading());
    const url = await page.evaluate(() => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        if (game.textures.exists('bg-town')) game.textures.remove('bg-town');
        return game.cache.json.get('textures').images['bg-town'];
    });
    let resume!: () => void;
    const pending = new Promise<void>(resolve => { resume = resolve; });
    await page.route('**/' + url + '*', async route => {
        await pending;
        await route.continue();
    }, { times: 1 });
    const progress = page.locator('.scene-loading[data-scene="ForestCampScene"]');
    try {
        await press(page, 86, 625);
        await expect(progress).toBeVisible();
        expect(await snapshot(page)).toMatchObject({ active: [camp], waypoint: 'forest_camp' });
    } finally {
        resume();
    }
    await waitForScene(page, 'TownScene');
    await expect(progress).toHaveCount(0);
    await press(page, 1193, 558);
    await waitForScene(page, camp);
    await waitLit(page);
    expect(await snapshot(page)).toMatchObject({ lit: true, waypoint: null });
});

test('pictorial pause freezes actors, preserves the mix and keeps the full menu reachable', async ({ page }) => {
    await seed(page, false, true);
    const mix = { music: .23, voice: 0, effects: .57 };
    await page.evaluate(async settings => {
        const { gameAudio } = await import('/src/audio/AudioDirector.ts');
        for (const key of ['music', 'voice', 'effects'] as const) gameAudio().setVolume(key, settings[key]);
    }, mix);
    await press(page, 697, 514);
    await waitLit(page);
    const state = () => page.evaluate(async () => {
        const { gameAudio } = await import('/src/audio/AudioDirector.ts');
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCampScene;
        return { paused: s.time.paused, quick: s.builder.get('campPauseShade').visible,
            settings: gameAudio().settings, age: s.light.age, hero: s.party.heroes[0].actor.frame.name,
            fox: s.party.fox.frame.name, opened: s.opened };
    });
    await press(page, 58, 58);
    const paused = await state();
    expect(paused).toMatchObject({ paused: true, quick: true, settings: mix, opened: false });
    await press(page, 715, 360);
    await press(page, 1075, 455);
    await page.waitForTimeout(510);
    expect(await state()).toEqual({ ...paused, settings: { music: 0, voice: 0, effects: 0 } });
    await capture(page, '14-pause');
    await press(page, 565, 360);
    expect(await state()).toMatchObject({ paused: false, quick: false, opened: false });
    await reloadParty(page, false, camp);
    await waitLit(page);
    await press(page, 58, 58);
    expect(await state()).toMatchObject({ paused: true, quick: true, settings: { music: 0, voice: 0, effects: 0 } });
    await press(page, 715, 360);
    expect((await state()).settings).toEqual(mix);
    await press(page, 58, 58);
    expect(await state()).toMatchObject({ paused: true, quick: false });
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await state()).paused).toBe(false);
    await press(page, 435, 405);
    await expect.poll(async () => (await snapshot(page)).hp).toBe(20);
});

test('cold reload, failed save and muted ignition stay usable without prose', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seed(page, false, true);
    await page.evaluate(() => localStorage.setItem('littleMathAdventure_audio_v1', JSON.stringify({
        effects: 0, music: 0, voice: 0,
    })));
    await reloadParty(page, false, camp);
    expect(await snapshot(page)).toMatchObject({ lit: false, controls: ['fire'] });
    await page.evaluate(() => {
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {
            if (key === 'littleMathAdventure_slot_0' && JSON.parse(value).player.forestCamps?.solo
                ?.unlockedWaypoints?.includes('forest_camp')) {
                Storage.prototype.setItem = original;
                throw new DOMException('camp storage fixture', 'QuotaExceededError');
            }
            return original.call(this, key, value);
        };
        // This is the single expected SaveSystem diagnostic, keep all other console errors visible.
        const report = console.error;
        console.error = (...args) => {
            if (args[0] === '[SaveSystem] Failed to save:' && args[1]?.message === 'camp storage fixture') {
                console.error = report;
                return;
            }
            report(...args);
        };
    });
    await press(page, 698, 511);
    expect(await snapshot(page)).toMatchObject({ lit: false, controls: ['retry'], ambient: 'amb.camp.night' });
    await capture(page, '11-retry');
    await press(page, 698, 283);
    await waitLit(page);
    await page.waitForTimeout(1000);
    expect((await snapshot(page)).sounds.filter(s => s.startsWith('vo.') || s === 'camp.ignite')).toEqual([]);
    await capture(page, '12-reduced');
    await press(page, 488, 404);
    await expect.poll(async () => (await snapshot(page)).hp).toBe(20);
    await press(page, 1076, 456);
    expect((await snapshot(page)).run?.totalGold).toBe(chestGold);
});


async function startGroveBattle(page: Page) {
    await press(page, 1131, 239);
    await waitForScene(page, 'ForestRoomScene');
    await page.evaluate(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestRoomScene;
        if (s.roomId !== 'ancient_grove' || !s.objectSprites.has('treant_1')) throw Error('Tree did not respawn');
        if (s.isExitAccessible(s.currentRoom.exits.find((e: any) => e.direction === 'right'))) throw Error('Tree can be bypassed');
        s.startBattle(s.currentRoom.objects.find((o: any) => o.id === 'treant_1'));
    });
    await readyBattle(page);
}

async function readyBattle(page: Page) {
    await waitForScene(page, 'BattleScene');
    await page.waitForFunction(() => {
        const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        return b.battleState.phase === 'player_turn' && b.input.enabled;
    });
}

async function winTree(page: Page, imperfect: boolean) {
    await startGroveBattle(page);
    if (imperfect) await markBattleAttemptImperfect(page);
    await winBattleToVictory(page);
    const receipt = await snapshot(page);
    expect(receipt.run?.roomStates?.ancient_grove.treant_1.defeated).toBe(true);
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.remoteContinueReady);
    await page.keyboard.press('Space');
    await waitForScene(page, 'ForestRoomScene');
    await page.evaluate(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestRoomScene;
        const exit = s.currentRoom.exits.find((e: any) => e.direction === 'right');
        if (!s.isExitAccessible(exit)) throw Error('Tree victory did not open the bridge');
        s.transitionToRoom(exit.targetRoom, exit.direction);
    });
    await waitForScene(page, 'ForestRiddleScene');
    return receipt;
}

async function bridge(page: Page, solve: boolean) {
    const gaps = await page.evaluate(async solve => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestRiddleScene;
        if (s.roomId !== 'ancient_bridge' || s.puzzleSolved || s.bridgeUnlocked || !s.input.enabled)
            throw Error('Old puzzle state survived death');
        if (!solve) {
            const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
            GameStateManager.getInstance().getPlayer().hp = 1;
        }
        const gaps = s.steppingStones.filter((stone: any) => stone.isDropZone);
        for (const [i, gap] of gaps.entries()) {
            const rock = s.floatingRocks.find((rock: any) => rock.placedInSlot === null
                && (i === 0 || solve ? rock.value === gap.expectedValue : rock.value !== gap.expectedValue));
            if (!rock) throw Error('No matching stone');
            s.placeRockInSlot(rock, gap);
        }
        return gaps.map((gap: any) => gap.slotIndex);
    }, solve);
    expect(gaps).toHaveLength(2);
    if (!solve) {
        await waitForScene(page, camp);
        await waitLit(page);
        return;
    }
    await page.evaluate(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestRiddleScene;
        if (!s.bridgeUnlocked) throw Error('Solved bridge stayed locked');
        s.scene.start('GuardianLairScene', { roomId: 'guardian_lair', fromDirection: 'left' });
    });
    await waitForScene(page, 'GuardianLairScene');
}

async function ritual(page: Page) {
    await page.evaluate(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuardianLairScene;
        if (s.ritualAlreadyCompleted || s.isMockScene || s.puzzleInstance.completed) throw Error('Ritual must be replayed');
        s.applyProductionRitualSuccess();
        s.startRealBattle();
    });
    await readyBattle(page);
    const boss = await page.evaluate(() => {
        const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        return { phases: b.bossPhases.length, first: b.currentBossPhase, story: b.storyVictory };
    });
    expect(boss).toEqual({ phases: encounters.bosses['verdant-guardian-v1'].phases.length, first: 0, story: 'forest-crystal' });
}

for (const coop of [false, true]) {
    test(`actual defeats replay the grove, both bridge gaps, offering and boss without paying twice (${coop ? 'pair' : 'solo'})`, async ({ page }) => {
        test.setTimeout(300_000);
        await seed(page, coop, true);
        await press(page, 697, 511);
        await waitLit(page);
        await expect.poll(async () => (await snapshot(page)).sounds.filter(s => s.startsWith('vo.camp.')))
            .toEqual(['vo.camp.girl']);
        const initial = await snapshot(page);
        await startGroveBattle(page);
        await page.evaluate(() => {
            const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
            b.battleState.playerHp = b.battleState.playerBHp = 0;
            b.setPhase('defeat');
        });
        await waitForScene(page, camp);
        await waitLit(page);
        expect((await snapshot(page)).run?.camp?.attempt).toBe(2);
        expect((await snapshot(page)).hp).toBe(7);
        await capture(page, '13-return');
        await press(page, 1075, 457);
        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCampScene.opened);
        const first = await winTree(page, true);
        await bridge(page, false);
        const failed = await snapshot(page);
        expect(failed.run?.camp?.attempt).toBe(3);
        expect(failed.run?.roomStates?.forest_riddle.bridge_riddle.completed).toBe(true);
        expect(failed.run?.puzzles?.['ancient_bridge:bridge']).toBeUndefined();
        expect(failed.opened).toBe(true);
        const second = await winTree(page, false);
        for (let i = 0; i < (coop ? 2 : 1); i++) {
            expect(first.saved[i].coins).not.toEqual(initial.saved[i].coins);
            expect(second.saved[i].coins).toEqual(first.saved[i].coins);
            // The missed perfect bonus is still available on a clean rematch.
            expect(second.saved[i].crystals.crystals.length).toBe(first.saved[i].crystals.crystals.length + 1);
        }
        await bridge(page, true);
        await ritual(page);
        const beforeDefeat = await snapshot(page);
        expect(beforeDefeat.saved[0].mana).toBe(failed.saved[0].mana + 3);
        await page.evaluate(async () => {
            const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
            const { CoopSessionManager } = await import('/src/systems/CoopSessionManager.ts');
            const coop = CoopSessionManager.getInstance();
            const spend = () => { GameStateManager.getInstance().getPlayer().potions = 0; };
            if (coop.isCoopActive()) coop.forBothPlayers(spend);
            else spend();
            const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
            b.currentBossPhase = b.bossPhases.length - 1;
            b.battleState.playerHp = b.battleState.playerBHp = 0;
            b.setPhase('defeat');
        });
        await waitForScene(page, camp);
        await waitLit(page);
        const restart = await snapshot(page);
        expect(restart.run?.camp?.attempt).toBe(4);
        expect(restart.run?.puzzles?.['guardian_lair:offering']).toBeUndefined();
        expect(restart.run?.roomStates?.guardian_lair).toBeUndefined();
        expect(restart.run?.totalGold).toBe(chestGold);
        expect(restart.sounds).toContain('camp.return');
        expect(restart.opened).toBe(true);
        await capture(page, '15-open-return');
        expect(restart.sounds.slice(restart.sounds.lastIndexOf('camp.return')).filter(s => s.startsWith('vo.camp.'))).toEqual([]);
        const third = await winTree(page, false);
        await bridge(page, true);
        await ritual(page);
        const finalAttempt = await snapshot(page);
        for (let i = 0; i < (coop ? 2 : 1); i++) {
            expect(third.saved[i].coins).toEqual(second.saved[i].coins);
            expect(third.saved[i].crystals).toEqual(second.saved[i].crystals);
            expect(finalAttempt.saved[i].mana).toBe(beforeDefeat.saved[i].mana);
            expect(finalAttempt.saved[i].potions).toBe(0);
        }
        await page.evaluate(() => {
            const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
            b.currentBossPhase = b.bossPhases.length - 1;
            b.battleState.enemies.forEach((e: any) => { e.hp = 0; });
            b.checkVictoryOrContinue();
        });
        await waitForScene(page, 'VictoryScene');
        const complete = await snapshot(page);
        expect(complete.run?.completed).toBe(true);
        expect(complete.saved[0].camps?.[coop ? partyKey : 'solo']).toBeUndefined();
        expect(complete.waypoint).toBeNull();
        const credited = (i: number) => complete.saved[i].value - finalAttempt.saved[i].value;
        const a = credited(0), b = coop ? credited(1) : 0;
        const paid = await page.evaluate(async () => {
            const { victoryReceipt } = await import('/src/systems/MathoriaFeedback.ts');
            const data = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.victoryData;
            return victoryReceipt(data, 0, !!data.coopMode).coins;
        });
        expect(paid).toBe(a + b);
        if (coop) expect(a - b).toBe(chestGold);
        else expect(a).toBeGreaterThanOrEqual(chestGold);
    });
}

// Opt in with LMA_CAMP_BENCH=1 and --repeat-each=3. Timings are evidence,
// not machine-dependent pass thresholds on a shared CI worker.
if (process.env.LMA_CAMP_BENCH === '1') for (const slow of [false, true]) {
    const profile = slow ? 'Canvas pair 4x' : 'WebGL solo';
    const measure = test.extend({
        channel: process.env.LMA_CAMP_BROWSER,
        hasTouch: slow,
        launchOptions: { args: [slow ? '--disable-gpu' : '--enable-unsafe-swiftshader', '--mute-audio'] },
    });
    measure.describe('camp timing ' + profile, () => {
        measure('walk, first visible frame and ignition', async ({ page }) => {
            const cdp = await page.context().newCDPSession(page);
            await seed(page, slow, false, async () => {
                if (slow) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
                await page.evaluate(() => {
                    const g = (window as any).__LITTLE_MATH_GAME__;
                    const c = g.scene.keys.ForestCampScene;
                    const m = (window as any).campTiming = {
                        start: 0, visible: 0, tap: 0, textures: 0, frames: [] as number[],
                    };
                    // Measure frames actually drawn by Phaser. An idle browser can
                    // keep sending animation callbacks even if the game stops.
                    g.events.on('postrender', () => m.frames.push(performance.now()));
                    g.scene.keys.ForestRoomScene.events.once('shutdown', () => {
                        m.start = performance.now();
                        m.textures = g.textures.getTextureKeys().filter((k: string) => k.startsWith('camp-')).length;
                    });
                    c.events.once('create', () => {
                        c.input.once('pointerup', () => { m.tap = performance.now(); });
                        g.events.once('postrender', () => requestAnimationFrame(() => { m.visible = performance.now(); }));
                    });
                });
                await page.waitForTimeout(650);
            });
            await page.waitForFunction(() => (window as any).campTiming.visible);
            await page.waitForTimeout(1800);
            await press(page, 697, 514, slow);
            await waitLit(page);
            await page.waitForTimeout(4300);
            const results = await page.evaluate(() => {
                const { start, visible, tap, textures, frames } = (window as any).campTiming;
                const stats = (from: number, to: number) => {
                    const f: number[] = frames.filter((t: number) => t >= from && t < to);
                    const ms = f.slice(1).map((t, i) => t - f[i]).sort((a, b) => a - b);
                    if (!ms.length) throw new Error('No rendered interval in the sampled camp state');
                    return { fps: Math.round(ms.length * 1000 / (f[f.length - 1] - f[0])),
                        p95ms: Math.round(ms[Math.floor(ms.length * .95)]), worstMs: Math.round(ms[ms.length - 1]) };
                };
                return { textures, entryMs: Math.round(visible - start), cold: stats(visible + 200, tap),
                    ignition: stats(tap, tap + 1200), lit: stats(tap + 1200, performance.now()) };
            });
            if (slow) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
            console.log('Camp timing', JSON.stringify({ profile, ...results }));
            expect((await snapshot(page)).renderer).toBe(slow ? 1 : 2);
            expect(results.textures).toBeGreaterThan(0);
            expect(results.entryMs).toBeGreaterThan(0);
            expect(results.lit.fps).toBeGreaterThan(0);
        });
    });
}
