import { expect, type Page } from 'playwright/test';
import encounters from '../../public/assets/data/encounters.json';
import rooms from '../../public/assets/data/underwater-rooms.json';
import { answerPearl } from '../underwater/hands-on-helpers';
import {
    activeHost,
    arenaButton,
    confirmDive,
    cut,
    fight,
    forge,
    fromAtlas,
    host,
    install,
    open,
    ritual,
    saved,
    scene,
    snap,
    step,
    swim,
    tap,
    test,
    town,
    view,
    waterReady,
} from './lake-steps';

// Long tablet playthrough. Same browser and save from the town before the first
// Silverpond battle to the second socket, with no scene jumps or victory setters.
const arena = 'SilverpondArenaMockScene';
const water = (page: Page, id: string, puzzle?: string) => activeHost(page, swim, id, puzzle ?? 'builder');
async function enter(page: Page, door: string, destination: string) {
    await scene(page, town);
    await page.waitForTimeout(600);
    await host(page, town, door);
    await scene(page, destination);
}
async function room(page: Page, id: string) {
    await page.waitForFunction(
        (id) => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            return (
                s.scene.isActive() &&
                s.roomId === id &&
                s.party.length &&
                !s.busy() &&
                s.exits.every((e: any) => e.hotspot.root.getData('waterState') !== 'revealing')
            );
        },
        id,
        { timeout: 55000 },
    );
    await page.waitForTimeout(440);
}
async function through(page: Page, exit: string, to: string) {
    await water(page, exit);
    await room(page, to);
}
async function guardian(page: Page, id: string) {
    await water(page, 'guardianHost');
    await fight(page, id);
    await room(page, id);
}
async function mechanism(
    page: Page,
    kind: 'currentPuzzle' | 'pumpPuzzle' | 'reversePuzzle' | 'routingPuzzle',
) {
    await water(page, 'mechanismHost');
    const press = async (id: string) => water(page, id, kind);
    await page.waitForFunction(
        (k) => (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene[k],
        kind,
    );
    if (kind === 'reversePuzzle') {
        for (let stage = 0; stage < rooms.rooms.sp_shell_shrine.mechanism.stages; stage++) {
            await page.waitForFunction(
                (stage) =>
                    (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.reversePuzzle
                        ?.challenge.stage === stage,
                stage,
            );
            const choice = await page.evaluate(
                () =>
                    (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.reversePuzzle
                        .challenge.answerIndex,
            );
            await press('reverseCard' + choice + 'Host');
            await press('iconReverseRunHost');
        }
    } else if (kind === 'currentPuzzle') {
        const cards = await page.evaluate(
            () =>
                (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.currentPuzzle.challenge
                    .solutions[0],
        );
        for (const i of cards) await press('currentCard' + i + 'Host');
        await press('iconCurrentRunHost');
    } else {
        const turns = await page.evaluate((kind) => {
            const p = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene[kind];
            return p.selected.map((n: number, i: number) =>
                kind === 'routingPuzzle'
                    ? Number(n !== p.challenge.solution[i])
                    : (p.challenge.solution[i] - n + 4) % 4,
            );
        }, kind);
        for (const [i, n] of turns.entries())
            for (let j = 0; j < n; j++) {
                await press((kind === 'routingPuzzle' ? 'routingSwitch' : 'pumpRotor') + i + 'Host');
                await page.waitForTimeout(350);
            }
        await press(kind === 'routingPuzzle' ? 'iconRoutingRunHost' : 'iconPumpRunHost');
    }
    await page.waitForFunction(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return s.progress().restoredMechanisms?.includes(s.room.mechanism.id) && !s.ui.modal;
    });
    await room(page, (await saved(page)).underwaterProgress!.roomId);
    await snap(page, kind);
}

async function clearArenas(page: Page) {
    const arenas = Object.values(encounters.scenes.ArenaScene.arenas).filter(
        (a) => a.cityId === 'silverpond',
    );
    for (const a of arenas) {
        await enter(page, 'arenaGateHost', arena);
        for (const [i, wave] of a.waves.entries()) {
            await test.step('Arena ' + a.cityArenaLevel + ' · ' + wave.id, async () => {
                await scene(page, arena);
                await page.waitForTimeout(510);
                const actual = await page.evaluate(() => {
                    const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.SilverpondArenaMockScene;
                    return [s.arenaLevel, s.arenaWave ?? s.currentWave ?? s.selectedWave];
                });
                expect(actual[0]).toBe(a.level);
                await arenaButton(page, 'startBattleButton');
                await fight(page, 'wave-' + a.level + '-' + i);
                expect((await saved(page)).arena.encounterResults?.[wave.id]?.completed).toBe(true);
                if (wave.id === a.metadata.completionEncounterId) {
                    const destination = await page.evaluate(
                        () =>
                            (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.victoryData
                                .returnScene,
                    );
                    expect(destination).toBe(a.cityArenaLevel === 3 ? 'SilverpondFairyRewardScene' : town);
                }
                console.log(wave.id, 'won');
            });
        }
    }
    for (let i = 0; i < 3; i++) {
        await page.waitForFunction(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.SilverpondFairyRewardScene;
            return s.scene.isActive() && s.actionButton?.enabled && !s.transitioning;
        });
        const [x, y] = await page.evaluate(() => {
            const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.SilverpondFairyRewardScene.actionButton
                .root;
            return [b.x, b.y];
        });
        await snap(page, 'gift-scale-' + i);
        await tap(page, x, y);
    }
    await scene(page, town);
    for (let i = 0; i < (duo ? 2 : 1); i++) {
        expect((await saved(page, i)).storyProgress).toMatchObject({
            hasWaterBreathingScale: true,
            hasFreedLakeFairy: true,
            hasSeenLakeFairyReward: true,
        });
    }
}
const duo = process.env.LAKE_PARTY === '2';
test(
    'from the first Silverpond arena through the lake to the rocket in a single session ' +
        (duo ? 'as a pair' : 'solo'),
    async ({ page }) => {
        test.setTimeout(60 * 60 * 1000);
        await open(page, 'arena', duo);
        await clearArenas(page);
        await enter(page, 'forgeDoorHost', forge);
        await view(page, 'shelf');
        await cut(page, 0);
        await ritual(page, 0, duo);
        for (const index of [1, 2, 3, 4]) {
            await expect(page.locator('#dive')).toHaveCount(0);
            await fromAtlas(page, index, duo);
        }
        await step(page, 'dive');
        await confirmDive(page);
        await room(page, 'sp_shallows');
        await guardian(page, 'sp_shallows');
        await through(page, 'exitRightHost', 'sp_bell_hub');
        await water(page, 'bellHost');
        for (let n = 0; n < rooms.rooms.sp_bell_hub.puzzle.requiredNotes; n++) await answerPearl(page, true);
        await room(page, 'sp_bell_hub');
        await through(page, 'branchRightHost', 'sp_sunken_canal');
        await guardian(page, 'sp_sunken_canal');
        await mechanism(page, 'pumpPuzzle');
        await through(page, 'exitChamberHost', 'sp_current_chamber');
        await guardian(page, 'sp_current_chamber');
        await mechanism(page, 'routingPuzzle');
        await through(page, 'exitReturnHost', 'sp_bell_hub');
        await through(page, 'exitGardenHost', 'sp_reed_garden');
        await guardian(page, 'sp_reed_garden');
        await mechanism(page, 'currentPuzzle');
        await through(page, 'exitShrineHost', 'sp_shell_shrine');
        await mechanism(page, 'reversePuzzle');
        await water(page, 'surfaceReturnHost');
        await enter(page, 'forgeDoorHost', forge);
        await view(page, 'shelf');
        await cut(page, 5);
        await ritual(page, 5, duo);
        await fromAtlas(page, 6, duo);
        if (!duo) await step(page, 'chartSwitch');
        await step(page, 'dive');
        await room(page, 'sp_shallows');
        await through(page, 'exitRightHost', 'sp_bell_hub');
        await through(page, 'exitDepthsHost', 'sp_depth_gate');
        await water(page, 'restHost');
        await page.waitForTimeout(1550);
        await guardian(page, 'sp_depth_gate');
        await through(page, 'exitHeartHost', 'sp_lake_heart');
        await guardian(page, 'sp_lake_heart');
        expect((await saved(page)).underwaterProgress?.depthCrystalClaimed).toBeFalsy();
        await water(page, 'surfaceReturnHost');
        await scene(page, 'UnderwaterDescentScene');
        await enter(page, 'forgeDoorHost', forge);
        await view(page, 'forge');
        await cut(page, 7);
        await ritual(page, 7, duo);
        await waterReady(page);
        await water(page, 'depthCrystalHost');
        await expect.poll(async () => (await saved(page)).underwaterProgress?.depthCrystalClaimed).toBe(true);
        await install(page, duo);
        for (let i = 0; i < (duo ? 2 : 1); i++)
            expect((await saved(page, i)).silverpondRituals!.completed).toHaveLength(8);
    },
);
