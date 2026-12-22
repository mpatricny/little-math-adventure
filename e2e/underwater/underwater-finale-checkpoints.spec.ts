import { finishVictory } from '../arena/helpers/victory-steps';
import { test, expect, openSeededGame, waitForScene } from '../arena/helpers/arena-harness';
import type { Page } from 'playwright/test';
import { tap, tapRoomHost, fightWithAnswers } from './hands-on-helpers';
import rooms from '../../public/assets/data/underwater-rooms.json';

const base = { schemaVersion: 1, active: true, introSeen: true, roomId: 'sp_depth_gate', entryId: 'bell',
    visitedRooms: ['sp_bell_hub'], defeatedEncounters: ['silverpond-depth-watch'], openedChests: [], bellNotes: 3, puzzleAttempts: 3,
    restoredMechanisms: ['garden-current', 'canal-pump', 'shrine-memory', 'chamber-routes'] };
const hero = { storyProgress: { hasCompletedIntro: true, hasUnlockedSilverpond: true, hasWaterBreathingScale: true },
    attack: 8, defense: 2, hp: 55, maxHp: 55, equippedWeapon: 'sword_iron', equippedShield: 'shield_iron', potions: 3 };

/** The room has arrived and finished showing what is newly open; until then it takes neither a hover nor a tap. */
async function settled(page: Page, roomId?: string) {
    await page.waitForFunction(id => {
        const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return s.scene.isActive() && (!id || s.roomId === id) && s.party.length > 0 && !s.transitioning && !s.revealing && !s.ui.modal;
    }, roomId);
}

test('all eleven room exits: idle, hover, pressed and out', async ({ page }) => {
    test.setTimeout(140_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await openSeededGame(page, false, {}, {}, { ...hero, underwaterProgress: base });
    await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('UnderwaterRoomScene'));
    await waitForScene(page, 'UnderwaterRoomScene');
    for (const [id, room] of Object.entries(rooms.rooms)) {
        await page.evaluate(id => {
            const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            s.scene.restart({ roomId: id, entryId: 'default' });
        }, id);
        // A door answers the pointer only once the room has stopped revealing its newly opened passages.
        await settled(page, id);
        await page.waitForTimeout(450);
        await page.screenshot({ path: `artifacts/underwater/finale-map-${id}-idle.png` });
        const h = await page.evaluate(exit => { const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            if (s.exits[0].id !== exit) throw new Error(`The first exit of the room is ${s.exits[0].id}, not ${exit}`);
            const o = s.exits[0].hotspot.root; return { x: o.x, y: o.y }; }, room.exits[0].id);
        const b = (await page.locator('canvas').boundingBox())!;
        await page.mouse.move(b.x + b.width * h.x / 1280, b.y + b.height * h.y / 720);
        await page.waitForTimeout(250);
        await page.screenshot({ path: `artifacts/underwater/finale-map-${id}-hover.png` });
        const alpha = await page.evaluate(() => { const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            const r = s.exits[0].hotspot.root; return r.getData('waterHoverGlow').alpha; });
        expect(alpha).toBeGreaterThan(.5);
        await page.mouse.down(); await page.waitForTimeout(220);
        await page.screenshot({ path: `artifacts/underwater/finale-map-${id}-pressed.png` });
        await page.mouse.move(b.x + b.width / 2, b.y + b.height * .98); await page.mouse.up();
        await page.waitForTimeout(220);
        await page.screenshot({ path: `artifacts/underwater/finale-map-${id}-out.png` });
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.roomId)).toBe(id);
    }
});

test('interrupted descent, calm dive to the lake heart and defeat checkpoint', async ({ page }) => {
    test.setTimeout(120_000);
    await openSeededGame(page, false, {}, {}, { ...hero, underwaterProgress: { ...base, restPoint: { roomId: 'sp_depth_gate', entryId: 'heart' } } });
    const enter = async () => {
        await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('UnderwaterRoomScene'));
        // The fissure to the lake heart is uncovered on the first visit; the room takes no tap until that is over.
        await waitForScene(page, 'UnderwaterRoomScene'); await settled(page);
    };
    const calmDive = async () => {
        const skip = await page.evaluate(() => {
            const root = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterDescentScene.children.getByName('descentSkipHost');
            return { x: root.x as number, y: root.y as number };
        });
        await tap(page, skip.x, skip.y);
    };
    const retainSaves = async () => {
        const saved = await page.evaluate(() => localStorage.getItem('littleMathAdventure_slot_0')!);
        await page.addInitScript(saved => localStorage.setItem('littleMathAdventure_slot_0', saved), saved);
    };
    await enter(); await tapRoomHost(page, 'exitHeartHost'); await waitForScene(page, 'UnderwaterDescentScene');
    await page.waitForTimeout(1400); await retainSaves(); await page.reload(); await waitForScene(page, 'MenuScene'); await enter();
    expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.roomId)).toBe('sp_depth_gate');
    await tapRoomHost(page, 'exitHeartHost'); await waitForScene(page, 'UnderwaterDescentScene'); await page.waitForTimeout(800);
    // The calm dive spares the swimmer the fish; the swim itself still runs its full course to the lake heart.
    await calmDive();
    expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterDescentScene.calm)).toBe(true);
    await waitForScene(page, 'UnderwaterRoomScene'); await settled(page, 'sp_lake_heart');
    expect(await page.evaluate(() => { const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return { id: s.roomId, defeated: s.progress().defeatedEncounters, seen: s.progress().descentSeen }; }))
        .toEqual({ id: 'sp_lake_heart', defeated: ['silverpond-depth-watch'], seen: true });
    // Exercise the production defeat-return entry independently of combat balance.
    await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.scene.restart({ battleLost: true }));
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.roomId)).toBe('sp_depth_gate');
});

for (const roomId of ['sp_glow_grotto', 'sp_depth_gate']) test(`new guardian encounter won through the math board: ${roomId}`, async ({ page }) => {
    test.setTimeout(180_000);
    await openSeededGame(page, false, {}, {}, { ...hero, underwaterProgress: { ...base, roomId, defeatedEncounters: [] } });
    await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('UnderwaterRoomScene'));
    await waitForScene(page, 'UnderwaterRoomScene'); await settled(page, roomId);
    await tapRoomHost(page, 'guardianHost'); await waitForScene(page, 'BattleScene');
    // These guardians are elite now: this hero in iron gear loses to them after some thirty faultless answers.
    // The fight therefore starts with them nearly beaten, and is still won through the math board.
    const answers = await fightWithAnswers(page, { enemyHp: 1, speed: 5, timeout: 120_000 });
    // The battle scene closes a moment before the victory screen is up, so look more than once.
    await expect.poll(() => page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.getScenes(true).map((s: any) => s.scene.key)),
        { message: `The fight ended after ${answers} answers` }).toContain('VictoryScene');
    await waitForScene(page, 'VictoryScene'); await finishVictory(page);
    await waitForScene(page, 'UnderwaterRoomScene'); await settled(page, roomId);
    expect(answers).toBeGreaterThan(3);
    const snapshot = await page.evaluate(() => { const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return { won: s.progress().defeatedEncounters.includes(s.room.encounter.id), x: s.party[0].x, target: s.builder.get('guardianHost').x }; });
    expect(snapshot.won).toBe(true); expect(snapshot.x).toBeCloseTo(snapshot.target);
});
