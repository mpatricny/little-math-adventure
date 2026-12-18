import { expect } from 'playwright/test';
import sites from '../../public/assets/data/puzzles/silverpond-sites.json';
import { COLORS } from '../../src/appearance/appearance.js';
import {
    town,
    book,
    forge,
    swim,
    test,
    tap,
    open,
    scene,
    snap,
    host,
    step,
    view,
    cut,
    ritual,
    saved,
    install,
    waterReady,
    activeHost,
    fromAtlas,
    confirmDive,
    fight,
    arenaButton,
} from './lake-steps';

test('Pythia sells a potion for copper, teaches and credits practice mana inside Silverpond', async ({
    page,
}) => {
    await open(page, 'town');
    await host(page, town, 'workshopDoorHost');
    await scene(page, book);
    await view(page, 'room');
    const balance = () =>
        page.evaluate(async () => {
            const { ProgressionSystem } = await import('/src/systems/ProgressionSystem.ts' as string);
            const { GameStateManager } = await import('/src/systems/GameStateManager.ts' as string);
            return ProgressionSystem.getTotalCoinValue(GameStateManager.getInstance().getPlayer().coins);
        });
    const money = await balance();
    const before = await saved(page);
    expect(before.potions).toBe(0);
    await snap(page, 'pythia-room');
    await step(page, 'potion');
    await view(page, 'potion');
    await snap(page, 'pythia-price');
    await step(page, 'buy');
    await expect.poll(async () => (await saved(page)).potions).toBe(1);
    expect(await balance()).toBe(money - 5);
    await step(page, 'close');
    await step(page, 'learn');
    await view(page, 'learn');
    await expect(page.locator('#returnDemo')).toBeVisible();
    await expect
        .poll(() =>
            page.evaluate(async () => {
                const { gameAudio } = await import('/src/audio/AudioDirector.ts' as string);
                return gameAudio()
                    .snapshot()
                    .events.some((e: any) => e.type === 'voice' && e.id.startsWith('vo.pythia.school.'));
            }),
        )
        .toBe(true);
    await step(page, 'returnDemo');
    await expect(page.locator('.pythia-atelier #play')).toBeVisible();
    await snap(page, 'practice');
    const lesson = (await saved(page)).mathoriaRituals!.lesson!;
    const child = Object.values(lesson.owners)[0];
    for (const key of child.puzzle.unknowns) {
        const val = child.puzzle.solution[key];
        await step(page, 'slot-' + key.replace(':', '-'));
        if (child.profile.max <= 10) await step(page, 'num' + val);
        else await page.keyboard.type(String(val));
    }
    await step(page, 'submit');
    await view(page, 'reward');
    await snap(page, 'practice-mana');
    const after = await saved(page);
    expect(after.mana).toBe(before.mana! + 1);
    expect(after.silverpondRituals!.completed).toHaveLength(0);
    await step(page, 'close');
    await view(page, 'room');
    await step(page, 'leave');
    await scene(page, town);
});

test('saves a real turtle rescue, cut and three-round ritual from the town doors', async ({ page }) => {
    test.setTimeout(300_000);
    await open(page, 'turtle');
    await snap(page, 'town');
    await host(page, town, 'forgeDoorHost');
    await scene(page, forge);
    await view(page, 'shelf');
    await expect(page.locator('[id^=recipe-]')).toHaveCount(1);
    await snap(page, 'shelf');
    await cut(page, 0);
    await ritual(page, 0, false, true);
    await expect(page.locator('#enter')).toBeDisabled();
    await expect(page.locator('#dive')).toHaveCount(0);
    await step(page, 'exitMap');
    await page.reload();
    await scene(page, town);
    expect((await saved(page)).silverpondRituals?.completed).toHaveLength(1);
    expect(await page.evaluate(() => localStorage.getItem('littleMathAdventure_slot_0'))).toBe(
        'unrelated-slot',
    );
    await page.waitForTimeout(500);
    await host(page, town, 'arenaGateHost');
    await scene(page, 'SilverpondArenaMockScene');
    await expect
        .poll(() =>
            page.evaluate(
                () => (window as any).__LITTLE_MATH_GAME__.scene.keys.SilverpondArenaMockScene.currentWave,
            ),
        )
        .toBe(1);
    await snap(page, 'turtle-next-wave', 600);
});

test('the settled pearl also takes a child to the surface without awarding the blue crystal', async ({
    page,
}) => {
    await open(page, 'pearl');
    await page.waitForFunction(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return s.children.getByName('guardianPearl')?.input?.enabled;
    });
    const arrow = () =>
        page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            const root = s.children.getByName('surfaceReturn');
            return { texture: root.list[0].texture.key, x: root.x, y: root.y };
        });
    const idle = await arrow();
    if (!test.info().project.use.hasTouch) {
        const position = await page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            const pearl = s.children.getByName('guardianPearl');
            return { x: pearl.x, y: pearl.y };
        });
        await page.mouse.move(position.x, position.y);
        await expect.poll(arrow).toEqual({ ...idle, texture: expect.stringContaining('active') });
        await snap(page, 'pearl-hover');
        await page.mouse.move(640, 210);
        await expect.poll(arrow).toEqual(idle);
        await snap(page, 'pearl-out');
    }
    await host(page, 'UnderwaterLakeHeart', 'heartGiftHost');
    await scene(page, 'UnderwaterDescentScene');
    await scene(page, town);
    const savedWater = (await saved(page)).underwaterProgress!;
    expect(savedWater.active).toBe(false);
    expect(savedWater.depthCrystalClaimed).toBeFalsy();
});

test('one click to surface, guardian gem, six alternating webs, then a single real blue crystal', async ({
    page,
}) => {
    await open(page, 'pearl', true);
    test.setTimeout(565_000);
    await snap(page, 'gift', 2140);
    await host(page, 'UnderwaterLakeHeart', 'surfaceReturnHost');
    await scene(page, 'UnderwaterDescentScene');
    await snap(page, 'rise', 1280);
    await scene(page, town);
    await page.waitForTimeout(440);
    await host(page, town, 'forgeDoorHost');
    await scene(page, forge);
    await view(page, 'forge');
    await cut(page, 7);
    await ritual(page, 7, true);
    await snap(page, 'freed', 1400);
    await host(page, 'UnderwaterLakeHeart', 'depthCrystalHost');
    await expect.poll(async () => (await saved(page)).underwaterProgress?.depthCrystalClaimed).toBe(true);
    expect((await saved(page, 1)).underwaterProgress?.depthCrystalClaimed).toBe(true);
    await snap(page, 'claim');
    await install(page, true);
});

test('returning to the map after the last web keeps the portal to the heart across reload', async ({
    page,
}) => {
    test.setTimeout(360_000);
    await open(page, 'pearl');
    await host(page, 'UnderwaterLakeHeart', 'surfaceReturnHost');
    await scene(page, town);
    await page.waitForTimeout(520);
    await host(page, town, 'forgeDoorHost');
    await scene(page, forge);
    await view(page, 'forge');
    await cut(page, 7);
    await ritual(page, 7, false, false, 'resume');
    const state = await saved(page);
    expect(state.silverpondRituals!.completed).toHaveLength(8);
    expect(state.underwaterProgress?.roomId).toBe('sp_lake_heart');
    expect(state.underwaterProgress?.depthCrystalClaimed).toBeFalsy();
    await host(page, 'UnderwaterLakeHeart', 'depthCrystalHost');
    await expect.poll(async () => (await saved(page)).underwaterProgress?.depthCrystalClaimed).toBe(true);
    await snap(page, 'claimed-before-staying');
    await activeHost(page, swim, 'modalCloseHost', 'ui');
    await waterReady(page);
    await snap(page, 'stay-at-heart');
    expect((await saved(page)).underwaterProgress?.active).toBe(true);
    await page.reload();
    await scene(page, swim);
    await waterReady(page);
    await expect
        .poll(() =>
            page.evaluate(() => {
                const room = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
                return [
                    room.children.getByName('surfaceReturn')?.input?.enabled,
                    room.children.getByName('zyxDepthCrystal')?.visible,
                    !!room.children.getByName('guardianPearl'),
                ];
            }),
        )
        .toEqual([true, false, false]);
    await host(page, 'UnderwaterLakeHeart', 'surfaceReturnHost');
    await scene(page, 'UnderwaterDescentScene');
    await scene(page, 'ZyxRocketInterludeScene');
    expect((await saved(page)).underwaterProgress).toMatchObject({
        active: false,
        depthCrystalClaimed: true,
    });
});

test('lights five distinct habitats and dives into the real shallows from the chart', async ({ page }) => {
    test.setTimeout(720_000);
    await open(page, 'town');
    await host(page, town, 'forgeDoorHost');
    await scene(page, forge);
    await view(page, 'shelf');
    await cut(page, 0);
    await ritual(page, 0, false);
    for (const n of [2, 3, 4, 1]) {
        await expect(page.locator('#dive')).toHaveCount(0);
        await fromAtlas(page, n);
    }
    await step(page, 'dive');
    await confirmDive(page);
    const p = await saved(page);
    expect(p.silverpondRituals!.completed).toHaveLength(5);
    expect(p.underwaterProgress?.active).toBe(true);
});

test('switches chart and accepts the immediately following tap on the new pier', async ({ page }) => {
    await open(page, 'seals', true);
    await host(page, town, 'workshopDoorHost');
    await scene(page, book);
    await view(page, 'room');
    await step(page, 'travel');
    await view(page, 'map');
    const pier = page.locator('#dive');
    const first = await pier.boundingBox();
    await step(page, 'chartSwitch');
    const second = await pier.boundingBox();
    expect(second).not.toEqual(first);
    await step(page, 'dive');
    await waterReady(page);
    expect((await saved(page)).underwaterProgress?.roomId).toBe('sp_shallows');
});

test('charges both restored mechanisms by doing the two deep rituals', async ({ page }) => {
    test.setTimeout(510_000);
    await open(page, 'seals', true);
    await host(page, town, 'forgeDoorHost');
    await scene(page, forge);
    await view(page, 'shelf');
    await cut(page, 5);
    await ritual(page, 5, true);
    await fromAtlas(page, 6, true);
    for (const i of [0, 1]) {
        const player = await saved(page, i);
        expect(player.silverpondRituals!.completed).toHaveLength(7);
        expect(player.underwaterProgress?.depthCrystalClaimed).toBeFalsy();
    }
    await step(page, 'chartSwitch');
    await step(page, 'dive');
    await scene(page, swim);
    await snap(page, 'back-under', 1400);
});

test('first arena battle rescues the turtle and enables its recipe in the local forge', async ({ page }) => {
    const arena = 'SilverpondArenaMockScene';
    test.setTimeout(500_000);
    await open(page, 'arena');
    await host(page, town, 'arenaGateHost');
    await scene(page, arena);
    await snap(page, 'arena', 560);
    await arenaButton(page, 'startBattleButton');
    await fight(page, 'arena-fight');
    await scene(page, arena);
    await page.waitForTimeout(590);
    await arenaButton(page, 'leaveButton');
    await scene(page, town);
    await page.waitForTimeout(410);
    await host(page, town, 'forgeDoorHost');
    await scene(page, forge);
    await view(page, 'shelf');
    await expect(page.locator('[id^=recipe-]')).toHaveCount(1);
    await cut(page, 0);
    await ritual(page, 0, false);
});

test('winning the real three-phase fight gives a pearl and a playable return to town', async ({ page }) => {
    test.setTimeout(570_000);
    await open(page, 'guardian', true);
    await snap(page, 'boss', 1120);
    await host(page, 'UnderwaterLakeHeart', 'guardianHost');
    await fight(page, 'boss-fight');
    await scene(page, swim);
    await waterReady(page);
    await snap(page, 'real-gift', 2100);
    for (const i of [0, 1]) {
        const player = await saved(page, i);
        expect(player.underwaterProgress?.defeatedEncounters).toContain('silverpond-depth-guardian');
        expect(player.underwaterProgress?.depthCrystalClaimed).toBeFalsy();
    }
    await host(page, 'UnderwaterLakeHeart', 'surfaceReturnHost');
    await scene(page, 'UnderwaterDescentScene');
    await scene(page, town);
    await page.waitForTimeout(450);
    await host(page, town, 'forgeDoorHost');
    await scene(page, forge);
    await view(page, 'forge');
    expect((await saved(page)).silverpondRituals?.forge.work?.id).toBe(sites.sites[7].petId);
});

test('two swimming bodies steer two live fox fish with the owners’ own rune colours', async ({ page }) => {
    await open(page, 'swim', true);
    const actors = () =>
        page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            return s.party.map((group: any) => {
                const [, hero, fish] = group.list;
                const source = fish.texture.getSourceImage();
                const rgba = source.getContext('2d').getImageData(0, 0, source.width, source.height).data;
                let hash = 0;
                for (let i = 3; i < rgba.length; i += 16)
                    if (rgba[i]) hash = (hash * 31 + i + rgba[i - 2]) >>> 0;
                return {
                    x: group.x,
                    fx: group.x + fish.x,
                    facing: hero.rig.frame.facing,
                    fishFace: Math.cos(fish.rig.turn),
                    colour: fish.getData('runeColor'),
                    body: hero.texture.key,
                    fish: fish.texture.key,
                    hash,
                };
            });
        });
    const still = await actors();
    expect(still).toHaveLength(2);
    expect(still[0].colour).not.toBe(still[1].colour);
    for (const i of [0, 1]) {
        expect(still[i].body).toMatch(/^mermaid-knight-/);
        expect(still[i].fish).toMatch(/^lake-fox-/);
        expect(still[i].colour).toBe(COLORS[(await saved(page, i)).heroLook!.color].hex);
    }
    await snap(page, 'pair-idle');
    await tap(page, 706, 367);
    await expect.poll(async () => (await actors())[0].x).toBeGreaterThan(645);
    const right = await actors();
    await snap(page, 'pair-right');
    await tap(page, 390, 385);
    await expect
        .poll(async () =>
            (await actors()).every((p: any) => p.x < 398 && p.facing < -0.86 && p.fishFace < -0.86),
        )
        .toBe(true);
    await snap(page, 'pair-left');
    const left = await actors();
    expect(left[0].x).toBeCloseTo(390, -1);
    expect(
        await page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            return s.scene.isActive() && !s.transitioning && s.party.every((p: any) => p.alpha === 1);
        }),
    ).toBe(true);
    for (const i of [0, 1]) {
        expect(right[i].fx - still[i].fx).toBeGreaterThan(200);
        expect(right[i].fx - left[i].fx).toBeGreaterThan(200);
        expect(right[i].hash).not.toBe(still[i].hash);
        expect(left[i].hash).not.toBe(right[i].hash);
        expect(left[i].fish).toBe(right[i].fish);
    }
});

test('the pearl, one-tap ascent and bench give ordered Czech voice cues on the real audio channel', async ({
    page,
}) => {
    await open(page, 'pearl');
    const events = () =>
        page.evaluate(async () => {
            const { gameAudio } = await import('/src/audio/AudioDirector.ts' as string);
            return gameAudio()
                .snapshot()
                .events.filter((e: any) => e.type === 'voice' && e.id.startsWith('vo.silverpond.heart.'))
                .map((e: any) => e.id.split('.').at(-1));
        });
    // First gesture after a direct link unlocks Web Audio without moving a hero.
    await page.keyboard.press('Shift');
    await expect.poll(events, { timeout: 30000 }).toEqual(['calm', 'held', 'up']);
    await host(page, 'UnderwaterLakeHeart', 'surfaceReturnHost');
    await scene(page, town);
    await expect.poll(events).toContain('back');
    await host(page, town, 'forgeDoorHost');
    await scene(page, forge);
    await view(page, 'forge');
    await expect.poll(events).toContain('forge');
    expect((await saved(page)).underwaterProgress?.depthCrystalClaimed).toBeFalsy();
});
