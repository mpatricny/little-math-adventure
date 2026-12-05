import type { Page } from 'playwright/test';
import { test, expect, openSeededGame } from '../arena/helpers/arena-harness';
import { tap, tapRoomHost, confirmDive, answerPearl } from './hands-on-helpers';

/** Taps a named control of the puzzle that is open, wherever its layout puts it. */
async function tapPuzzle(page: Page, puzzle: 'wordChest' | 'bellPuzzle', id: string): Promise<void> {
    const at = await puzzlePoint(page, puzzle, id);
    await tap(page, at.x, at.y);
}

async function puzzlePoint(page: Page, puzzle: 'wordChest' | 'bellPuzzle', id: string): Promise<{ x: number; y: number }> {
    return page.evaluate(({ puzzle, id }) => {
        const host = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene[puzzle].builder.get(id);
        return { x: host.x as number, y: host.y as number };
    }, { puzzle, id });
}

/** A hint ripens after half a minute of trying. This is a walk through the layouts, so it only winds that clock on. */
async function ripenHint(page: Page): Promise<void> {
    await page.evaluate(() => { (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.events.emit('update', 0, 30000); });
}

const copper = (page: Page) => page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.player().coins.copper as number);

async function checkLayout(page: Page): Promise<void> {
    expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.ui.auditLayout())).toEqual([]);
}

for (const viewport of [{ width: 1280, height: 720 }, { width: 1024, height: 768 }, { width: 1280, height: 800 }]) {
    test(`hands-on visual layout and touch states ${viewport.width}x${viewport.height}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.addInitScript(() => {
            const original = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function (kind: string, ...args: any[]) {
                if (kind === 'webgl' || kind === 'webgl2' || kind === 'experimental-webgl') return null;
                return (original as any).call(this, kind, ...args);
            } as typeof original;
        });
        await openSeededGame(page);
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.renderer.type)).toBe(1);
        await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('UnderwaterRoomScene', { preview: true, fromSurface: true }));
        // The dive is explained by a picture with a single OK to acknowledge it.
        await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.ui?.confirmation?.enabled);
        const prefix = `artifacts/underwater/learning-${viewport.width}x${viewport.height}`;
        await checkLayout(page);
        await page.screenshot({ path: `${prefix}-intro.png` });
        const box = (await page.locator('canvas').boundingBox())!;
        const point = (x: number, y: number) => ({ x: box.x + x / 1280 * box.width, y: box.y + y / 720 * box.height });
        const geometry = () => page.evaluate(() => {
            const b = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.ui.confirmation;
            return [b.root.x, b.root.y, b.root.width, b.root.height, b.root.scaleX, b.root.scaleY, b.label.scaleX];
        });
        const normal = await geometry(), dive = point(normal[0], normal[1]);
        await page.mouse.move(dive.x, dive.y); await checkLayout(page);
        expect(await geometry()).toEqual(normal);
        await page.screenshot({ path: `${prefix}-hover.png` });
        await page.mouse.down(); await checkLayout(page);
        expect(await geometry()).toEqual(normal);
        await page.screenshot({ path: `${prefix}-pressed.png` });
        await page.mouse.move(5, 5); await page.mouse.up();
        expect(await geometry()).toEqual(normal);
        await confirmDive(page);
        await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.party.length > 0);
        // Hints cost a coin each; the disposable explorer of the preview starts with none.
        await page.evaluate(() => { (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.player().coins.copper = 5; });
        await page.waitForTimeout(3200);
        await checkLayout(page);
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.ui.roomControls.length)).toBe(0);
        await page.screenshot({ path: `${prefix}-shallows.png` });
        await tapRoomHost(page, 'chestHost');
        await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.wordChest);
        await checkLayout(page);
        await page.screenshot({ path: `${prefix}-word-chest.png` });
        await tapPuzzle(page, 'wordChest', 'iconUnlockHost');
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.progress().openedChests)).toEqual([]);
        const lockBeforeHint = await page.evaluate(() => [...(globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.wordChest.letters]);
        // Before it has ripened the hint neither reveals anything nor takes a coin.
        await tapPuzzle(page, 'wordChest', 'iconClueHost');
        expect(await copper(page)).toBe(5);
        await ripenHint(page);
        await tapPuzzle(page, 'wordChest', 'iconClueHost');
        expect(await copper(page)).toBe(4);
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.wordChest.letters)).toEqual(lockBeforeHint);
        expect(await page.evaluate(() => {
            const modal = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.ui.modal;
            return modal.list.filter((o: any) => /^cipherClue/.test(o.name))
                .flatMap((o: any) => o.list).filter((o: any) => /^cipherResult/.test(o.name) && o.text).length;
        })).toBe(1);
        await checkLayout(page);
        await page.screenshot({ path: `${prefix}-word-hint.png` });
        await tapPuzzle(page, 'wordChest', 'iconCloseHost');
        await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.scene.restart({ roomId: 'sp_bell_hub', entryId: 'shallows' }));
        await page.waitForFunction(() => { const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            return s.party.length > 0 && s.roomId === 'sp_bell_hub' && !s.revealing && !s.transitioning; });
        await page.waitForTimeout(800);
        await checkLayout(page);
        await page.screenshot({ path: `${prefix}-hub.png` });
        const entrance = await page.evaluate(() => { const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            const host = s.builder.get(s.room.exits[0].host); return { x: host.x as number, y: host.y as number }; });
        const doorway = point(entrance.x, entrance.y);
        await page.mouse.move(doorway.x, doorway.y); await page.waitForTimeout(250);
        await page.screenshot({ path: `${prefix}-entrance-hover.png` });
        await tapRoomHost(page, 'bellHost');
        await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.bellPuzzle?.phase === 'building');
        await checkLayout(page);
        await page.screenshot({ path: `${prefix}-bell.png` });
        const selected = () => page.evaluate(() => [...(globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.bellPuzzle.selected]);
        const cards = [await puzzlePoint(page, 'bellPuzzle', 'flowCard0Host'), await puzzlePoint(page, 'bellPuzzle', 'flowCard1Host')];
        const steps = [await puzzlePoint(page, 'bellPuzzle', 'flowStep0Host'), await puzzlePoint(page, 'bellPuzzle', 'flowStep1Host')];
        await tap(page, cards[0].x, cards[0].y); expect(await selected()).toEqual([0, null]);
        await tap(page, steps[0].x, steps[0].y); expect(await selected()).toEqual([null, null]);
        const supply = point(cards[0].x, cards[0].y), socket = point(steps[1].x, steps[1].y);
        await page.mouse.move(supply.x, supply.y); await page.mouse.down();
        await page.mouse.move(socket.x, socket.y, { steps: 12 }); await page.mouse.up();
        expect(await selected()).toEqual([null, 0]);
        await tap(page, cards[1].x, cards[1].y); expect(await selected()).toEqual([1, 0]);
        await checkLayout(page);
        await page.screenshot({ path: `${prefix}-selected.png` });
        // A pearl cannot occupy both sockets; drag moves it, never copies it.
        const first = point(steps[0].x, steps[0].y);
        await page.mouse.move(supply.x, supply.y); await page.mouse.down();
        await page.mouse.move(first.x, first.y, { steps: 12 }); await page.mouse.up();
        expect(await selected()).toEqual([0, null]);
        await tap(page, steps[0].x, steps[0].y);
        // Incomplete submission is not a wrong arithmetic attempt.
        await tapPuzzle(page, 'bellPuzzle', 'bellInstrumentHost');
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.progress().puzzleAttempts)).toBe(0);
        for (const correct of [false, true]) {
            await answerPearl(page, correct, false);
            await checkLayout(page);
            await page.screenshot({ path: `${prefix}-${correct ? 'correct' : 'wrong'}.png` });
            const attempts = await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.progress().puzzleAttempts);
            await tapPuzzle(page, 'bellPuzzle', 'bellInstrumentHost');
            expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.progress().puzzleAttempts)).toBe(attempts);
            await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.bellPuzzle?.phase === 'building');
        }
        // Closing cancels feedback timers; no modal may reopen unexpectedly.
        await answerPearl(page, false, false);
        await tapPuzzle(page, 'bellPuzzle', 'iconCloseHost');
        await page.waitForTimeout(2500);
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.ui.modal)).toBeNull();
        await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.openPuzzle());
        const before = await copper(page);
        await ripenHint(page);
        await tapPuzzle(page, 'bellPuzzle', 'iconFlowHintHost');
        await tapPuzzle(page, 'bellPuzzle', 'iconFlowHintHost');
        await checkLayout(page);
        await page.screenshot({ path: `${prefix}-hint.png` });
        expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.bellPuzzle.hintLevel)).toBe(2);
        // Two levels of help, two coins.
        expect(await copper(page)).toBe(before - 2);
        // Deliberately break all three previous regression classes to validate the guard itself.
        expect(await page.evaluate(() => {
            const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            s.ui.modal.list.find((o: any) => o.name === 'waterModalFrame').scaleY *= 1.2;
            const text = s.ui.modal.list.find((o: any) => o.name === 'bellTargetHost');
            text.y = 5; text.frame.source.resolution = 1;
            return s.ui.auditLayout();
        })).toEqual(expect.arrayContaining([expect.stringContaining('distorted artwork'), expect.stringContaining('text moved outside'), expect.stringContaining('text texture resolution')]));
    });
}
