import { test, expect, openSeededGame, waitForScene } from '../arena/helpers/arena-harness';
import { tap, solveOpenChest } from './hands-on-helpers';
import type { Page } from 'playwright/test';

type PuzzleScreen = 'currentPuzzle' | 'pumpPuzzle' | 'wordChest';
type Point = { x: number; y: number };

// A wait that will never come true fails where it stands instead of running out the whole test's clock.
test.beforeEach(async ({ page }) => { page.setDefaultTimeout(30_000); });

/** Where the layout has a named element of the room, or of the puzzle screen that is open. */
async function hostPoint(page: Page, id: string, puzzle?: PuzzleScreen): Promise<Point> {
    return page.evaluate(({ id, puzzle }) => {
        const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const host = (puzzle ? s[puzzle].builder : s.builder).get(id);
        if (!host) throw new Error(`No element called ${id}`);
        return { x: host.x as number, y: host.y as number };
    }, { id, puzzle });
}
async function hostTap(page: Page, id: string, puzzle?: PuzzleScreen): Promise<void> {
    const point = await hostPoint(page, id, puzzle);
    await tap(page, point.x, point.y);
}
/** Taps the touch target the room made for one of its hosts; some are smaller than the picture they belong to. */
async function hotspotTap(page: Page, hostId: string): Promise<void> {
    const point = await page.evaluate(name => {
        const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const root = s.hotspots.find((hotspot: any) => hotspot.root.name === name)?.root;
        if (!root?.input?.enabled) throw new Error(`${name} cannot be touched now`);
        return { x: root.x as number, y: root.y as number };
    }, hostId.replace('Host', 'Interact'));
    await tap(page, point.x, point.y);
}

for (const viewport of [{ width: 1280, height: 720 }, { width: 1024, height: 768 }, { width: 1280, height: 800 }]) {
    test(`branch tablet visuals, healing approach, physical drums and valves ${viewport.width}x${viewport.height}`, async ({ page }) => {
        test.setTimeout(100_000);
        await page.setViewportSize(viewport);
        await page.addInitScript(() => {
            const original = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function (kind: string, ...args: any[]) {
                if (['webgl', 'webgl2', 'experimental-webgl'].includes(kind)) return null;
                return (original as any).call(this, kind, ...args);
            } as typeof original;
        });
        await openSeededGame(page, false, {}, {}, {
            // One coin buys the hint whose layout is reviewed below.
            hp: 7, maxHp: 40, coins: { copper: 5, silver: 0, gold: 0, pouch: 0 }, storyProgress: { hasCompletedIntro: true, hasUnlockedSilverpond: true, hasWaterBreathingScale: true },
            underwaterProgress: { schemaVersion: 1, active: true, introSeen: true, roomId: 'sp_bell_hub', entryId: 'shallows',
                visitedRooms: [], defeatedEncounters: [], openedChests: [], bellNotes: 3, puzzleAttempts: 3 },
        });
        const prefix = `artifacts/underwater/branches-canvas-${viewport.width}x${viewport.height}`;
        const audit = async () => expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.ui.auditLayout())).toEqual([]);
        // A room is ready once it has finished showing what has opened; until then it takes no touches.
        const ready = async (room: string) => page.waitForFunction(room => {
            const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            return s.scene.isActive() && s.roomId === room && s.party.length > 0 && !s.ui.modal && !s.transitioning && !s.revealing;
        }, room);
        const startRoom = async (roomId: string) => {
            await page.evaluate(roomId => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.scene.restart({ roomId, entryId: 'bell' }), roomId);
            await ready(roomId); await page.waitForTimeout(650);
        };
        await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('UnderwaterRoomScene'));
        await ready('sp_bell_hub'); await page.waitForTimeout(650);
        await page.screenshot({ path: `${prefix}-hub-open.png` });
        // Both passages off the hub have been shown open, and the showing is remembered.
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.progress().revealedPassages))
            .toEqual(expect.arrayContaining(['sp_bell_hub:garden', 'sp_bell_hub:canal']));
        const spring = await hostPoint(page, 'restHost');
        await hotspotTap(page, 'restHost');
        // Healing waits until the hero has swum to the spring.
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.player().hp)).toBe(7);
        await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.player().hp === 40);
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.party[0].x)).toBeCloseTo(spring.x);
        expect(await page.evaluate(() => Boolean((globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.children.getByName('underwaterHealing')))).toBe(true);
        await page.screenshot({ path: `${prefix}-healing.png` });
        await startRoom('sp_reed_garden'); await audit();
        await page.screenshot({ path: `${prefix}-garden-guards.png` });
        expect(await page.evaluate(() => {
            const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            return s.party[0].depth > s.builder.get('mechanismHost').depth;
        })).toBe(true);
        await page.evaluate(() => {
            const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            s.progress().defeatedEncounters.push('silverpond-garden-patrol', 'silverpond-canal-blockade');
        });
        await startRoom('sp_reed_garden'); await hotspotTap(page, 'mechanismHost');
        await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.currentPuzzle);
        await audit(); await page.screenshot({ path: `${prefix}-currents-empty.png` });
        const b = (await page.locator('canvas').boundingBox())!;
        const point = (at: Point) => ({ x: b.x + at.x / 1280 * b.width, y: b.y + at.y / 720 * b.height });
        // Drag the first pearl from the tray into the second step of the current.
        const card = point(await hostPoint(page, 'currentCard0Host', 'currentPuzzle')), slot = point(await hostPoint(page, 'currentStep1Host', 'currentPuzzle'));
        await page.mouse.move(card.x, card.y); await page.mouse.down();
        await page.mouse.move(slot.x, slot.y, { steps: 12 }); await page.mouse.up();
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.currentPuzzle.selected)).toEqual([null, 0, null]);
        await page.screenshot({ path: `${prefix}-currents-dragged.png` });
        await hostTap(page, 'currentStep1Host', 'currentPuzzle');
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.currentPuzzle.selected)).toEqual([null, null, null]);
        // Three pearls that do not bring both fish home.
        const wrongPlan = await page.evaluate(() => {
            const c = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.currentPuzzle.challenge;
            return c.cards.flatMap((_: number, a: number) => c.cards.flatMap((__: number, b: number) => c.cards.map((___: number, d: number) => [a, b, d])))
                .find((plan: number[]) => new Set(plan).size === 3 && !c.solutions.some((s: number[]) => s.every((n, i) => n === plan[i]))) as number[];
        });
        for (const i of wrongPlan) await hostTap(page, `currentCard${i}Host`, 'currentPuzzle');
        await hostTap(page, 'iconCurrentRunHost', 'currentPuzzle'); await audit();
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.currentPuzzle.phase)).toBe('feedback');
        await page.screenshot({ path: `${prefix}-currents-wrong.png` });
        await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.currentPuzzle.phase === 'building');
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.progress().restoredMechanisms ?? [])).not.toContain('garden-current');
        // The real 30-second wait for a hint is covered by underwater-interactions; here only its layout is reviewed.
        await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.events.emit('update', 0, 30000));
        await hostTap(page, 'iconCurrentHintHost', 'currentPuzzle'); await hostTap(page, 'iconCurrentHintHost', 'currentPuzzle'); await audit();
        // The first hint names what the fish need, the second lays the first pearl.
        expect(await page.evaluate(() => {
            const p = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.currentPuzzle;
            return { hints: p.hintLevel, firstPearl: p.selected[0] === p.challenge.solutions[0][0] };
        })).toEqual({ hints: 2, firstPearl: true });
        await page.screenshot({ path: `${prefix}-currents-hint.png` });
        await hostTap(page, 'iconCloseHost', 'currentPuzzle');
        await startRoom('sp_sunken_canal');
        await page.screenshot({ path: `${prefix}-canal.png` });
        await hotspotTap(page, 'mechanismHost');
        await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.pumpPuzzle);
        await audit(); await page.screenshot({ path: `${prefix}-pump.png` });
        await hostTap(page, 'pumpRotor0Host', 'pumpPuzzle');
        await hostTap(page, 'iconCloseHost', 'pumpPuzzle'); // Cancel while the valve's 220 ms animation is still running.
        await page.waitForTimeout(500);
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.ui.modal)).toBeNull();
        await hotspotTap(page, 'mechanismHost');
        await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.pumpPuzzle);
        // Every valve starts off its mark, so running the pump now is a wrong attempt.
        await hostTap(page, 'iconPumpRunHost', 'pumpPuzzle'); await audit();
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.progress().restoredMechanisms ?? [])).not.toContain('canal-pump');
        await page.screenshot({ path: `${prefix}-pump-wrong.png` });
        await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.pumpPuzzle.phase === 'building');
        const turns = await page.evaluate(() => {
            const p = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.pumpPuzzle;
            return p.selected.map((n: number, i: number) => (p.challenge.solution[i] - n + 4) % 4);
        });
        for (let i = 0; i < turns.length; i++) for (let n = 0; n < turns[i]; n++) { await hostTap(page, `pumpRotor${i}Host`, 'pumpPuzzle'); await page.waitForTimeout(240); }
        await hostTap(page, 'iconPumpRunHost', 'pumpPuzzle'); await audit(); await page.screenshot({ path: `${prefix}-pump-correct.png` });
        await ready('sp_sunken_canal');
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.progress().restoredMechanisms ?? [])).toContain('canal-pump');
        const chest = await hostPoint(page, 'chestHost');
        await hotspotTap(page, 'chestHost');
        await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.wordChest);
        await audit(); await page.screenshot({ path: `${prefix}-physical-lock.png` });
        const geometry = await page.evaluate(() => {
            const p = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.wordChest;
            return p.letters[0];
        });
        const wheel = point(await hostPoint(page, 'wordWheel0Host', 'wordChest'));
        await page.mouse.move(wheel.x, wheel.y); await page.mouse.down();
        await page.waitForTimeout(60); await page.screenshot({ path: `${prefix}-lock-rotating.png` });
        await page.mouse.up(); await page.waitForTimeout(180); await audit();
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.wordChest.letters[0])).not.toBe(geometry);
        await solveOpenChest(page); await ready('sp_sunken_canal');
        // The hero stopped a little short of the chest, and that is where a reload finds them.
        const beside = chest.x - 80;
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.party[0].x)).toBeCloseTo(beside);
        const saved = await page.evaluate(() => localStorage.getItem('littleMathAdventure_slot_0'));
        await page.addInitScript(saved => localStorage.setItem('littleMathAdventure_slot_0', saved!), saved);
        await page.reload(); await waitForScene(page, 'MenuScene');
        await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('UnderwaterRoomScene'));
        await ready('sp_sunken_canal');
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.party[0].x)).toBeCloseTo(beside);
        await page.screenshot({ path: `${prefix}-reload-at-chest.png` });
    });
}
