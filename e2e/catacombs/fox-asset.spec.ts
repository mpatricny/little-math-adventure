import { test, expect, openSeededGame, waitForScene } from '../arena/helpers/arena-harness';

import { seedModuleEvidence } from './helpers/observatory';

test.beforeEach(async ({ page }) => {
    await page.route('**/v1/me', route => route.fulfill({
        status: 200, contentType: 'application/json', body: JSON.stringify({ authenticated: false }),
    }));
});

for (const renderer of ['canvas', 'webgl']) test(`workshop fox portrait and observatory return ${renderer}`, async ({ page }) => {
    if (renderer === 'canvas') await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type: string, ...args: any[]) {
            if (type.includes('webgl')) return null;
            return (original as any).call(this, type, ...args);
        } as typeof original;
    });
    await openSeededGame(page, false, {}, {}, {
        unlockedPets: ['catacomb_creature_A'],
        // This case reviews the pet portrait, after the separate first-visit
        // demonstration. Never let that overlay conceal the screenshot target.
        seenGuides: ['pythia.intro.v1'],
    });
    expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.renderer.type)).toBe(renderer === 'canvas' ? 1 : 2);
    await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('PythiaWorkshopScene'));
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__?.scene.isActive('PythiaWorkshopScene'), undefined, { timeout: 35_000 });
    expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.PythiaWorkshopScene.children.list
        .some((o: any) => o.name?.startsWith('guide:')))).toBe(false);
    await page.locator('.pythia-atelier #guide').click();
    await expect(page.locator('.pythia-atelier')).toHaveAttribute('data-site', 'fox-den');
    await expect(page.locator('.pythia-atelier #home')).toBeVisible();
    await expect(page.locator('.pythia-atelier #following')).toHaveCount(0);
    for (const width of [1280, 1024]) {
        await page.setViewportSize({ width, height: width === 1280 ? 720 : 768 });
        await page.waitForTimeout(200);
        await page.screenshot({ path: `artifacts/coop-difficulty/fox-${renderer}-${width}.png` });
    }
    await page.locator('.pythia-atelier #atlas').click();
    await expect(page.locator('.pythia-atelier #enter')).toBeDisabled();
    await page.screenshot({path: `artifacts/coop-difficulty/fox-${renderer}-selected.png`});
    // Returning to a real trial still requires the child's practice history.
    await page.evaluate(async () => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        Object.assign(GameStateManager.getInstance().getMasteryData()!.subAtoms.A1, { state: 'secure', examBestMedal: 'gold' });
    });
    await seedModuleEvidence(page, 'A1');
    await page.evaluate(() => {
        const g = (window as any).__LITTLE_MATH_GAME__;
        g.scene.keys.PythiaWorkshopScene.scene.start('CatacombTrialScene', { examType: 'fluency_challenge', subAtomId: 'A1' });
    });
    await waitForScene(page, 'CatacombTrialScene');
    await page.waitForFunction(() => !!(window as any).__LITTLE_MATH_GAME__.scene.keys.CatacombTrialScene.round?.board.getActiveProblemSnapshot());
    expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.CatacombTrialScene.round.art.mural.gems.length)).toBe(10);
});
