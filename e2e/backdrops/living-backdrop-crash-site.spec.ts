import { test, expect, openSeededGame } from '../arena/helpers/arena-harness';
import { mkdir } from 'node:fs/promises';
import type { Page } from 'playwright/test';

const directory = 'artifacts/backdrops/crash-site';
// Headless Chromium only offers WebGL through the software rasteriser.
test.use({ launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

async function openCrashSite(page: Page) {
    // openSeededGame installs all API/dev-save/diagnostic mocks before navigation.
    await openSeededGame(page);
    await page.evaluate(() => { (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('CrashSiteScene'); });
    await page.waitForFunction(() => {
        const scene = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.CrashSiteScene;
        return scene.scene.isActive() && scene.player;
    });
}

const backdrop = (page: Page) => page.evaluate(() => {
    const game = (globalThis as any).__LITTLE_MATH_GAME__, scene = game.scene.keys.CrashSiteScene, fx = scene.livingBackdrop;
    const painting = scene.children.list.find((object: any) => object.type === 'Image' && object.texture?.key === 'crash-site-background');
    const count = (kind: string) => (fx?.count(kind) ?? 0) as number;
    return {
        renderer: game.renderer.type as number, living: Boolean(fx), shader: Boolean(fx?.shader?.visible), painting: painting.visible as boolean,
        smoke: count('smoke'), sparkles: count('sparkles'), leaves: count('leaves'), motes: count('motes'),
        sprites: scene.children.list.filter((object: any) => String(object.name).startsWith('livingBackdrop:')).length as number,
        sway: (fx?.shader?.uniforms.uPhase.value.x ?? null) as number | null,
        clouds: (fx?.shader?.uniforms.uSky.value.x ?? null) as number | null,
        drifted: (fx?.particles ?? []).map((entry: any) => Math.round(entry.image.x * 10 + entry.image.y)) as number[],
    };
});

test('the crash site smokes, sways and glints in WebGL', async ({ page }) => {
    await mkdir(directory, { recursive: true });
    await openCrashSite(page);
    // Read the backdrop at once: the software rasteriser used here is slow enough that the
    // frame-rate guard returns to the painted still a few seconds later.
    const first = await backdrop(page);
    expect(first.renderer).toBe(2);
    // The shader replaces the still image; smoke, glints, leaves and pollen come from the authored profile.
    expect(first).toMatchObject({ living: true, shader: true, painting: false, smoke: 18, sparkles: 14, leaves: 5, motes: 34 });
    const before = await page.screenshot({ path: `${directory}/webgl-0.png` });
    await page.waitForTimeout(1500);
    const after = await page.screenshot({ path: `${directory}/webgl-1.png` });
    const second = await backdrop(page);
    expect(second.shader).toBe(!second.painting);
    expect(second.sway).not.toBe(first.sway);
    // The wind blows left, so the clouds travel left too.
    expect(second.clouds!).toBeLessThan(first.clouds!);
    expect(second.drifted).not.toEqual(first.drifted);
    expect(before.equals(after)).toBe(false);
    // The effects belong to the backdrop: tapping the meadow still walks the hero towards Zyx.
    const heroX = () => page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.CrashSiteScene.player.x as number);
    const start = await heroX();
    const box = (await page.locator('canvas').boundingBox())!;
    await page.touchscreen.tap(box.x + 260 / 1280 * box.width, box.y + 650 / 720 * box.height);
    await expect.poll(heroX).toBeGreaterThan(start + 100);
});

test('Canvas keeps the painted still with a lighter set of smoke and leaves', async ({ page }) => {
    await mkdir(directory, { recursive: true });
    await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind: string, ...args: any[]) {
            return kind.includes('webgl') ? null : original.call(this, kind as any, ...args);
        } as typeof original;
    });
    await openCrashSite(page);
    const state = await backdrop(page);
    expect(state.renderer).toBe(1);
    // Glowing kinds need additive blending, which Canvas does at a crawl.
    expect(state).toMatchObject({ living: true, shader: false, painting: true, sparkles: 0, motes: 0 });
    expect(state.smoke).toBeGreaterThan(3);
    expect(state.smoke).toBeLessThan(12);
    expect(state.leaves).toBeGreaterThan(0);
    await page.waitForTimeout(600);
    expect((await backdrop(page)).drifted).not.toEqual(state.drifted);
    await page.screenshot({ path: `${directory}/canvas.png` });
});

test('reduced motion keeps the crash site still', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openCrashSite(page);
    expect(await backdrop(page)).toMatchObject({ living: false, shader: false, painting: true, sprites: 0 });
});
