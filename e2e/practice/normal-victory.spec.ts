import { finishVictory, victoryStep } from '../arena/helpers/victory-steps';
import { mkdir } from 'node:fs/promises';
import type { Page } from 'playwright/test';
import { test, expect, openSeededGame, startDefaultArenaPreview, activateCoopSession, waitForScene, winBattleToVictory } from '../arena/helpers/arena-harness';
import { tapPracticeControl as tap } from './controls';
import { tap as tapAt } from '../underwater/hands-on-helpers';

const review = 'artifacts/normal-victory-review';
const canvas = (page: Page) => page.locator('#game-container canvas');
test.beforeAll(() => mkdir(review, { recursive: true }).then(() => undefined));

async function prepare(page: Page, { coop = false, final = false, trainB = false } = {}): Promise<void> {
    await openSeededGame(page, coop, {}, {}, { attack: 38, seenGuides: ['arena.free.v1'] }, undefined, '/?renderer=canvas');
    await page.evaluate(async ({ coop, final, trainB }) => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { createInitialComparisonChapterState } = await import('/src/systems/ComparisonLearningSystem.ts');
        const { setArenaEncounterResult } = await import('/src/systems/ArenaProgressSystem.ts');
        const game = GameStateManager.getInstance();
        const waves = (window as any).__LITTLE_MATH_GAME__.cache.json.get('encounters').scenes.ArenaScene.arenas[1].waves;
        for (const slot of coop ? [0, 1] : [0]) {
            game.loadSlot(slot);
            const data = game.getMasteryData();
            data.comparisonChapter = createInitialComparisonChapterState('complete');
            data.practice = { mode: 'progress', defaultMode: 'progress', introductionSeen: true };
            if (trainB && slot === 1) {
                data.subAtoms.A1.state = 'secure';
                data.practice = { mode: 'practice', targetId: 'A1', introductionSeen: true };
            }
            const p = game.getPlayer();
            if (final || slot === 1) {
                p.unlockedPets.push('slime_green', 'purple_demon');
                waves.slice(0, final ? -1 : 1).forEach((wave: any, i: number) => setArenaEncounterResult(p, 1, i, wave.id,
                    { completed: true, perfectWave: true, crystalsEarned: 2 }));
            }
            game.save();
        }
        game.loadSlot(0);
    }, { coop, final, trainB });
    if (coop) await activateCoopSession(page);
}

async function receipt(page: Page) {
    await waitForScene(page, 'BattleScene');
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.phase === 'player_turn');
    await winBattleToVictory(page);
    const step = await victoryStep(page);
    expect(step.kind).toBe('shared');
    const info = await page.evaluate(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene;
        const result = s.children.getByName('twoPaths');
        const all: any[] = [];
        const visit = (object: any) => { all.push(object); object.list?.forEach(visit); };
        visit(result);
        return { data: s.victoryData, destination: s.destination,
            actions: all.filter(o => o.input?.enabled && o.name).map(o => o.name),
            textures: all.filter(o => o.texture).map(o => o.texture.key), words: all.filter(o => o.text).map(o => o.text) };
    });
    expect(info.actions).toEqual(['pathContinue']);
    expect(info.textures).not.toContain('__MISSING');
    expect(step.rescued).toHaveLength(info.data.foes.length);
    return { ...info, step };
}

for (const area of ['forest', 'bridge', 'underwater', 'tutorial'] as const) {
    test('victory leads back to the pictured ' + area + ' location', async ({ page }) => {
        if (area === 'underwater') await page.setViewportSize({ width: 1024, height: 768 });
        await prepare(page);
        const target = area === 'underwater' ? 'UnderwaterRoomScene' : area === 'bridge' ? 'ForestRiddleScene' : area === 'forest' ? 'ForestRoomScene' : 'CrashSiteScene';
        let forestDestination: string[] = [];
        if (area === 'forest' || area === 'bridge') {
            await page.evaluate(async roomId => {
                const { JourneySystem } = await import('/src/systems/JourneySystem.ts');
                JourneySystem.getInstance().startRoomJourney('verdant_forest', roomId, true);
                (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('ForestRoomScene', { roomId });
            }, area === 'bridge' ? 'forest_riddle' : 'forest_edge');
            await waitForScene(page, target);
            forestDestination = await page.evaluate(target => {
                const s = (window as any).__LITTLE_MATH_GAME__.scene.keys[target];
                if (target === 'ForestRiddleScene') {
                    const backdrop = s.sceneBuilder.get('Forest Riddle').list.find((o: any) => o.getData('layerConfig')?.name === 'bg');
                    s.startMushroomBattle();
                    return [s.roomData.nameCs, backdrop.texture.key];
                }
                s.startBattle(s.currentRoom.objects.find((o: any) => o.id === 'wolf_1'));
                return [s.currentRoom.nameCs, s.currentRoom.background];
            }, target);
        } else if (area === 'underwater') {
            await page.evaluate(async () => {
                const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
                const { visitUnderwaterRoom, getUnderwaterProgress } = await import('/src/systems/UnderwaterProgressSystem.ts');
                const { LAKE_SURFACE, newLakeProgress } = await import('/src/systems/SilverpondRituals.ts');
                const p = GameStateManager.getInstance().getPlayer();
                p.storyProgress = { ...p.storyProgress, hasCompletedIntro: true, hasUnlockedSilverpond: true, hasWaterBreathingScale: true };
                p.silverpondRituals = newLakeProgress();
                p.silverpondRituals.completed = LAKE_SURFACE.map(site => ({ siteId: site.id, roundId: 'victory-' + site.id }));
                visitUnderwaterRoom(p, 'sp_post_wreck', 'garden');
                getUnderwaterProgress(p).introSeen = true;
                (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('UnderwaterRoomScene', { roomId: 'sp_post_wreck', entryId: 'garden' });
            });
            await waitForScene(page, target);
            await page.waitForFunction(() => {
                const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
                return s.party.length > 0 && !s.busy();
            });
            const point = await page.evaluate(() => {
                const h = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.builder.get('guardianHost');
                return { x: h.x, y: h.y };
            });
            await tapAt(page, point.x, point.y);
        } else {
            await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('CrashSiteScene'));
            await waitForScene(page, target);
            await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.CrashSiteScene.startBattle());
        }
        const view = await receipt(page);
        expect(view.data.returnScene).toBe(target);
        expect(view.data.returnData.battleWon).toBe(true);
        const room = { bridge: forestDestination, forest: forestDestination, underwater: ['Vrak poštovní lodi', 'underwater-post-wreck-bg'],
            tutorial: ['Zyxova loď', 'crash-site-background'] }[area];
        expect([view.destination.place, view.destination.texture]).toEqual(room);
        expect(view.textures).toContain('path-destination-' + room[1]);
        expect(view.step.art).toBe({ forest: '10b-les', bridge: '10f-most', underwater: '10c-pod-hladinou', tutorial: '10g-lod' }[area]);
        expect(view.words).not.toContain(room[0]);
        for (const foe of view.data.foes) expect(view.words).not.toContain(foe.name);
        await canvas(page).screenshot({ path: review + '/' + area + '.png' });
        const steps = await finishVictory(page);
        expect(steps.some(s => s.kind === 'progress' || s.kind === 'level')).toBe(true);
        await waitForScene(page, target);
        expect(await page.evaluate(target => (window as any).__LITTLE_MATH_GAME__.scene.keys[target].sys.settings.data, target)).toMatchObject(view.data.returnData);
    });
}

for (const mode of ['coop', 'mixed', 'final'] as const) {
    test('arena victory shows the saved ' + mode + ' result and next destination', async ({ page }) => {
        await prepare(page, { coop: mode !== 'final', final: mode === 'final', trainB: mode === 'mixed' });
        await startDefaultArenaPreview(page);
        await tap(page, 'startBattleButton');
        const { data, step, words } = await receipt(page);
        expect(step.art).toBe('11-spolu');
        expect(words).toContain('Vlna ' + (data.arenaWave + 1) + ' / 5');
        if (mode === 'final') {
            expect(data.arenaCompleted).toBe(true);
            expect(data.completedWaves.every(Boolean)).toBe(true);
        } else {
            expect(data.personalLoot).toHaveLength(2);
            expect(data.personalLoot[0].completedWaves[data.arenaWave]).toBe(true);
            expect(data.personalLoot[0].unlockedPet).toBeTruthy();
            expect(data.personalLoot[1].unlockedPet).toBeFalsy();
            expect(data.personalLoot[0].crystalDrops.length).toBeGreaterThan(data.personalLoot[1].crystalDrops.length);
        }
        await canvas(page).screenshot({ path: review + '/arena-' + mode + '.png' });
        const steps = await finishVictory(page);
        const personal = steps.filter(s => s.kind === 'progress' || s.kind === 'practice');
        expect(personal.map(s => [s.owner, s.kind])).toEqual(mode === 'final' ? [[0, 'progress']]
            : [[0, 'progress'], [1, mode === 'mixed' ? 'practice' : 'progress']]);
        await waitForScene(page, data.returnScene);
    });
}
