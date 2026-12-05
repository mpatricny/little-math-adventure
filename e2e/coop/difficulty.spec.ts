import { test, expect, openSeededGame, waitForScene, startArenaPreview, startBattleFromPreview } from '../arena/helpers/arena-harness';
import type { Page } from 'playwright/test';
import { nextBattleControl } from '../helpers/battle-controls';

async function click(page: Page, x: number, y: number) {
    const box = (await page.locator('canvas').boundingBox())!;
    await page.mouse.click(box.x + x * box.width / 1280, box.y + y * box.height / 720);
}

test('different starting bands survive preparation, player switches, combat and reload', async ({ page }) => {
    await openSeededGame(page, true);
    await page.evaluate(async () => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { PlacementInitializer } = await import('/src/systems/PlacementInitializer.ts');
        const gs = GameStateManager.getInstance();
        sessionStorage.setItem('lma-e2e-preserve-saves', 'true');
        for (const [slot, band] of [[0, 'A'], [1, 'D']] as const) {
            gs.loadSlot(slot);
            PlacementInitializer.applyBandSelection(band, gs);
            gs.getPlayer().equippedWeapon = 'sword_wooden';
            gs.getPlayer().hp = gs.getPlayer().maxHp = 100;
            // Both players have already been shown round the shop and the arena, so no first-visit guide
            // steps in front of the preparation.
            gs.getPlayer().seenGuides = ['shop.intro.v1', 'shop.sword.v1', 'shop.shield.v1', 'arena.free.v1'];
            gs.save();
        }
    });
    // Start from hydrated saves, including the real placement field and base combat level 1.
    await page.reload();
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__?.scene.isActive('MenuScene'), undefined, { timeout: 30_000 });
    await page.evaluate(async () => {
        const { CoopSessionManager } = await import('/src/systems/CoopSessionManager.ts');
        CoopSessionManager.getInstance().startSession(0, 1);
        (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('ShopScene');
    });
    await waitForScene(page, 'ShopScene');
    for (const band of ['A', 'D']) {
        const point = await page.evaluate(() => {
            const r = (window as any).__LITTLE_MATH_GAME__.scene.keys.ShopScene.prepButtons.sword.root.getBounds();
            return { x: r.centerX, y: r.centerY };
        });
        await click(page, point.x, point.y);
        for (let n = 0; n < 3; n++) {
            await page.waitForFunction(n => {
                const o = (window as any).__LITTLE_MATH_GAME__.scene.keys.ShopScene.preparationOverlay;
                return o.root.getData('phase') === 'training' && o.root.getData('activeProblemIndex') === n
                    && o.mathBoard.acceptingAnswer;
            }, n);
            const key = await page.evaluate(() => {
                const o = (window as any).__LITTLE_MATH_GAME__.scene.keys.ShopScene.preparationOverlay;
                return o.sampleProblems[o.attemptsCompleted].masteryKey;
            });
            expect(key).toMatch(new RegExp(`^${band}1:`));
            if (n === 0) await page.screenshot({ path: `artifacts/coop-difficulty/preparation-${band}.png` });
            await page.evaluate(() => {
                const o = (window as any).__LITTLE_MATH_GAME__.scene.keys.ShopScene.preparationOverlay;
                const p = o.sampleProblems[o.attemptsCompleted];
                o.mathBoard.submitChoice(p.choices.indexOf(p.answer));
            });
            // The board shows the finished sum and waits for its arrow before the overlay moves on.
            await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ShopScene.preparationOverlay.mathBoard.sequentialView.state.pendingNext);
            await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ShopScene.preparationOverlay.mathBoard.sequentialView.advance());
        }
        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ShopScene.preparationOverlay.root.getData('phase') === 'complete');
        await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ShopScene.preparationOverlay.close(true));
        if (band === 'A') {
            await click(page, 380, 640);
            await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ShopScene.gameState.getPlayer().name === 'Borek');
            // The switch loads the slot synchronously, then restarts Phaser on
            // the next frame. Wait for the replacement controls before clicking.
            await page.waitForTimeout(350);
        }
    }
    await startArenaPreview(page, { arenaLevel: 1, wave: 0, encounterId: 'arena-1-wave-1' });
    await startBattleFromPreview(page);
    const seen = new Set<string>();
    const deadline = Date.now() + 90_000;
    while (Date.now() < deadline && seen.size < 2) {
        const control = await nextBattleControl(page);
        if (control.kind === 'done') break;
        if (control.kind === 'answer' && ['player_math', 'player_b_math'].includes(control.phase)) {
            const player = control.player!;
            expect(control.problem.masteryKey).toMatch(new RegExp(`^${player === 'A' ? 'A' : 'D'}1:`));
            if (!seen.has(player)) await page.screenshot({ path: `artifacts/coop-difficulty/battle-${player}.png` });
            seen.add(player);
        }
        if (control.kind !== 'wait') await click(page, control.x, control.y);
        await page.waitForTimeout(400);
    }
    expect([...seen].sort()).toEqual(['A', 'B']);
    await page.reload();
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__?.scene.isActive('MenuScene'), undefined, { timeout: 30_000 });
    expect(await page.evaluate(() => [0, 1].map(slot => JSON.parse(localStorage.getItem(`littleMathAdventure_slot_${slot}`)!).mathStats.masteryData.selectedStartBand))).toEqual(['A', 'D']);
});
